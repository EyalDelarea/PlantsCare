#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# shellcheck source=./lib/frontend-deps.sh
source "$ROOT_DIR/scripts/lib/frontend-deps.sh"

source_of_truth_ready() {
  docker compose exec -T backend sh -lc 'test -f "${SOURCE_OF_TRUTH_PATH}/plants.json"'
}

print_source_of_truth_help() {
  cat >&2 <<'EOF'
SOURCE_OF_TRUTH_PATH is not configured with a valid BalconyPhotos folder.

Create a local `.env` from `.env.example` and set:
  SOURCE_OF_TRUTH_PATH=/absolute/path/to/BalconyPhotos

The folder must contain `plants.json` at its root.
EOF
}

compose_service_running() {
  local service="$1"
  docker compose ps --status running --services 2>/dev/null | grep -qx "$service"
}

stop_repo_process_on_port() {
  local port="$1"
  local label="$2"
  local pids

  pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  [ -z "$pids" ] && return 0

  for pid in $pids; do
    local command
    local process_cwd
    command="$(ps -p "$pid" -o command= 2>/dev/null || true)"
    process_cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | awk '/^n/ { sub(/^n/, ""); print; exit }')"

    if [[ "$process_cwd" == "$ROOT_DIR/frontend" ]] || [[ "$process_cwd" == "$ROOT_DIR/backend" ]] || [[ "$command" == *"$ROOT_DIR/frontend"* ]] || [[ "$command" == *"$ROOT_DIR/backend"* ]] || [[ "$command" == *"next dev"* ]] || [[ "$command" == *"next start"* ]] || [[ "$command" == *"uvicorn app.main:app"* ]]; then
      echo "Stopping existing $label on port $port (pid $pid)..."
      kill "$pid" >/dev/null 2>&1 || true
    else
      echo "Port $port is already in use by a different process:" >&2
      echo "${process_cwd:-unknown cwd} :: $command" >&2
      echo "Stop that process and run 'make dev' again." >&2
      exit 1
    fi
  done
}

echo "[1/6] Checking frontend dependencies..."
LOCKFILE_HASH="$(frontend_lockfile_hash "$ROOT_DIR")"
PROBE_OUTPUT="$(probe_frontend_dependencies)"
INSTALLED_HASH="$(probe_frontend_value installed_hash "$PROBE_OUTPUT")"
INSTALL_STATUS="$(probe_frontend_value status "$PROBE_OUTPUT")"

if should_refresh_frontend_deps "$LOCKFILE_HASH" "$INSTALLED_HASH" "$INSTALL_STATUS"; then
  echo "Refreshing frontend dependencies in Docker volume..."
  docker compose rm -sf frontend >/dev/null 2>&1 || true
  refresh_frontend_dependencies "$LOCKFILE_HASH"
else
  echo "Frontend dependencies are up to date."
fi

if compose_service_running frontend; then
  echo "Frontend container already running on port 3000. Reusing it."
else
  stop_repo_process_on_port 3000 "frontend server"
fi

echo "[2/6] Starting frontend, backend, worker, and local services..."
docker compose up -d postgres redis minio backend worker frontend

echo "[3/6] Waiting for Postgres..."
until docker compose exec -T postgres pg_isready -U balcony -d balcony >/dev/null 2>&1; do
  sleep 1
done

echo "[4/6] Applying database migrations..."
docker compose exec -T backend alembic upgrade head

echo "[5/6] Checking whether the balcony seed is missing..."
PLANT_COUNT="$(
  docker compose exec -T backend python - <<'PY'
from sqlalchemy import func, select

from app.database import SessionLocal
from app.models import Plant

session = SessionLocal()
try:
    count = session.scalar(select(func.count()).select_from(Plant)) or 0
    print(count)
finally:
    session.close()
PY
)"
PLANT_COUNT="$(printf '%s\n' "$PLANT_COUNT" | tr -d '\r' | tail -n 1)"

if [ "$PLANT_COUNT" = "0" ]; then
  if ! source_of_truth_ready; then
    print_source_of_truth_help
    exit 1
  fi
  echo "[5/6] No plants found. Seeding from SOURCE_OF_TRUTH_PATH..."
  docker compose exec -T backend python -m seed.seed
else
  echo "[5/6] Existing balcony data found. Skipping destructive reseed."
fi

echo "[6/6] App is up."
echo "Frontend: http://localhost:3000"
echo "Backend:  http://localhost:8000/health"
echo "Worker:   docker compose logs -f worker"
echo "Logs:     make logs"
