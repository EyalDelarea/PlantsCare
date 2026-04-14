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

echo "[1/5] Starting required services..."
docker compose up -d postgres minio backend >/dev/null

echo "[2/5] Waiting for Postgres..."
until docker compose exec -T postgres pg_isready -U balcony -d balcony >/dev/null 2>&1; do
  sleep 1
done

echo "[3/5] Removing stored photo objects from MinIO..."
docker compose exec -T backend python - <<'PY'
from app.services.storage import StorageError, get_storage_service

try:
    storage = get_storage_service()
    storage.ensure_bucket()
    paginator = storage.client.get_paginator("list_objects_v2")
    keys: list[dict[str, str]] = []
    for page in paginator.paginate(Bucket=storage.bucket):
        keys.extend({"Key": item["Key"]} for item in page.get("Contents", []))

    for index in range(0, len(keys), 1000):
        storage.client.delete_objects(
            Bucket=storage.bucket,
            Delete={"Objects": keys[index:index + 1000], "Quiet": True},
        )

    print(f"Deleted {len(keys)} stored objects from bucket '{storage.bucket}'.")
except StorageError as exc:
    print(f"Skipping storage purge: {exc}")
PY

echo "[4/5] Resetting database data from SOURCE_OF_TRUTH_PATH..."
if ! source_of_truth_ready; then
  print_source_of_truth_help
  exit 1
fi
docker compose exec -T backend python -m seed.seed >/dev/null

echo "[5/5] Clearing frontend cache volumes..."
clear_frontend_volumes

echo "Purge complete."
echo "The database was rebuilt from the source-of-truth folder, operational data was cleared, and frontend Docker caches were reset."
