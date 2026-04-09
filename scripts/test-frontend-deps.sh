#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# shellcheck source=./lib/frontend-deps.sh
source "$ROOT_DIR/scripts/lib/frontend-deps.sh"

assert_refresh() {
  local expected="$1"
  local installed="$2"
  local status="$3"
  local message="$4"

  if ! should_refresh_frontend_deps "$expected" "$installed" "$status"; then
    echo "FAIL: $message"
    exit 1
  fi
}

assert_skip_refresh() {
  local expected="$1"
  local installed="$2"
  local status="$3"
  local message="$4"

  if should_refresh_frontend_deps "$expected" "$installed" "$status"; then
    echo "FAIL: $message"
    exit 1
  fi
}

assert_equals() {
  local expected="$1"
  local actual="$2"
  local message="$3"

  if [ "$expected" != "$actual" ]; then
    echo "FAIL: $message"
    echo "expected: $expected"
    echo "actual:   $actual"
    exit 1
  fi
}

assert_refresh "abc" "" "ok" "missing lockfile state should trigger a refresh"
assert_refresh "abc" "old" "ok" "hash mismatch should trigger a refresh"
assert_refresh "abc" "abc" "missing" "broken npm install should trigger a refresh"
assert_skip_refresh "abc" "abc" "ok" "matching hash with healthy npm install should skip refresh"

PROBE_OUTPUT=$'installed_hash=abc123\nstatus=ok'
assert_equals "abc123" "$(probe_frontend_value installed_hash "$PROBE_OUTPUT")" "probe parser should extract the installed hash"
assert_equals "ok" "$(probe_frontend_value status "$PROBE_OUTPUT")" "probe parser should extract the install status"

echo "frontend dependency checks passed"
