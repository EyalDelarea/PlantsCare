#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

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

if compose_service_running frontend; then
  echo "Frontend container already running on port 3000. Reusing it."
else
  stop_repo_process_on_port 3000 "frontend server"
fi

echo "[1/5] Starting frontend, backend, worker, and local services..."
docker compose up -d postgres redis minio backend worker frontend

echo "[2/5] Waiting for Postgres..."
until docker compose exec -T postgres pg_isready -U balcony -d balcony >/dev/null 2>&1; do
  sleep 1
done

echo "[3/5] Applying database migrations..."
docker compose exec -T backend alembic upgrade head

echo "[4/5] Checking whether the balcony seed is missing..."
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
  echo "[4/5] No plants found. Seeding the fixed balcony layout..."
  docker compose exec -T backend python -m seed.seed
else
  echo "[4/5] Existing balcony data found. Skipping destructive reseed."
fi

echo "[5/5] App is up."
echo "Frontend: http://localhost:3000"
echo "Backend:  http://localhost:8000/health"
echo "Worker:   docker compose logs -f worker"
echo "Logs:     make logs"
