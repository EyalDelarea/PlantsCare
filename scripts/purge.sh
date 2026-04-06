#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[1/4] Starting required services..."
docker compose up -d postgres minio backend >/dev/null

echo "[2/4] Waiting for Postgres..."
until docker compose exec -T postgres pg_isready -U balcony -d balcony >/dev/null 2>&1; do
  sleep 1
done

echo "[3/4] Removing stored photo objects from MinIO..."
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

echo "[4/4] Resetting database data to the fixed balcony seed..."
docker compose exec -T backend python -m seed.seed >/dev/null

echo "Purge complete."
echo "The balcony structure was restored, and operational data was cleared."
