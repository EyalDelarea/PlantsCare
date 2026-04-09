#!/usr/bin/env bash

frontend_lockfile_hash() {
  local root_dir="$1"
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$root_dir/frontend/package-lock.json" | awk '{ print $1 }'
    return
  fi

  sha256sum "$root_dir/frontend/package-lock.json" | awk '{ print $1 }'
}

should_refresh_frontend_deps() {
  local expected_hash="$1"
  local installed_hash="${2:-}"
  local install_status="${3:-missing}"

  if [ -z "$installed_hash" ]; then
    return 0
  fi

  if [ "$installed_hash" != "$expected_hash" ]; then
    return 0
  fi

  if [ "$install_status" != "ok" ]; then
    return 0
  fi

  return 1
}

probe_frontend_dependencies() {
  docker compose run --rm --no-deps frontend sh -lc '
    installed_hash="$(cat /app/node_modules/.package-lock.hash 2>/dev/null || true)"
    if npm ls --depth=0 >/dev/null 2>&1; then
      status="ok"
    else
      status="missing"
    fi
    printf "installed_hash=%s\nstatus=%s\n" "$installed_hash" "$status"
  '
}

probe_frontend_value() {
  local key="$1"
  local probe_output="$2"

  printf '%s\n' "$probe_output" | awk -F= -v key="$key" '
    $1 == key {
      print substr($0, length($1) + 2)
      exit
    }
  '
}

refresh_frontend_dependencies() {
  local lockfile_hash="$1"
  docker compose run --rm --no-deps -e LOCKFILE_HASH="$lockfile_hash" frontend sh -lc '
    npm ci
    printf "%s\n" "$LOCKFILE_HASH" > /app/node_modules/.package-lock.hash
  '
}

clear_frontend_volumes() {
  docker compose rm -sf frontend >/dev/null 2>&1 || true
  docker volume rm -f balcony_frontend_node_modules balcony_frontend_next >/dev/null 2>&1 || true
}
