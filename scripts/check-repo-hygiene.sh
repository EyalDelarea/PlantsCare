#!/usr/bin/env bash

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

fail() {
  echo "repo hygiene check failed: $1" >&2
  exit 1
}

tracked_env_files="$(git ls-files '.env' '.env.*' ':!:*.example' ':!:**/.env.example')"
if [[ -n "$tracked_env_files" ]]; then
  echo "$tracked_env_files"
  fail "tracked environment files detected"
fi

tracked_key_files="$(git ls-files '*.pem' '*.key' '*.p12' '*.pfx' 'id_rsa' 'id_ed25519')"
if [[ -n "$tracked_key_files" ]]; then
  echo "$tracked_key_files"
  fail "tracked private key or certificate files detected"
fi

tracked_local_db_files="$(git ls-files '*.sqlite' '*.sqlite3' '*.db')"
if [[ -n "$tracked_local_db_files" ]]; then
  echo "$tracked_local_db_files"
  fail "tracked local database artifacts detected"
fi

echo "repo hygiene check passed"
