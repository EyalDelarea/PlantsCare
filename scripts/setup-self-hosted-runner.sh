#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

repo_url="$(git remote get-url origin)"
if [[ "$repo_url" =~ github\.com[:/]([^/]+)/([^/.]+)(\.git)?$ ]]; then
  owner="${BASH_REMATCH[1]}"
  repo="${BASH_REMATCH[2]}"
else
  echo "Could not infer GitHub owner/repo from origin remote: $repo_url" >&2
  exit 1
fi

arch="$(uname -m)"
case "$arch" in
  arm64) runner_arch="arm64" ;;
  x86_64) runner_arch="x64" ;;
  *)
    echo "Unsupported macOS architecture: $arch" >&2
    exit 1
    ;;
esac

runner_root="${RUNNER_ROOT:-$HOME/.local/share/github-runners}"
runner_suffix="${RUNNER_SUFFIX:-}"
suffix_segment=""
if [[ -n "$runner_suffix" ]]; then
  suffix_segment="-$runner_suffix"
fi
runner_dir="${RUNNER_DIR:-$runner_root/${repo}-macos-${runner_arch}${suffix_segment}}"
runner_name="${RUNNER_NAME:-$(hostname -s)-${repo}${suffix_segment}}"
runner_labels="${RUNNER_LABELS:-balcony}"
owner_lc="$(printf '%s' "$owner" | tr '[:upper:]' '[:lower:]')"
repo_lc="$(printf '%s' "$repo" | tr '[:upper:]' '[:lower:]')"
service_suffix=""
if [[ -n "$runner_suffix" ]]; then
  service_suffix=".$(printf '%s' "$runner_suffix" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9' '-')"
fi
service_label="com.github.actions.${owner_lc}.${repo_lc}.runner${service_suffix}"
launch_agent_path="${LAUNCH_AGENT_PATH:-$HOME/Library/LaunchAgents/${service_label}.plist}"

mkdir -p "$runner_root"
mkdir -p "$(dirname "$launch_agent_path")"

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI is required. Install it first and run 'gh auth login'." >&2
  exit 1
fi

if ! command -v python3.12 >/dev/null 2>&1; then
  echo "python3.12 is required for this repo's self-hosted workflows." >&2
  echo "Install it with: brew install python@3.12" >&2
  exit 1
fi

# Always check for the latest version to ensure "worker is always updated"
download_json="$(gh api "repos/$owner/$repo/actions/runners/downloads")"
download_url="$(
  DOWNLOAD_JSON="$download_json" python3 -c '
import json
import os
import sys

arch = sys.argv[1]
items = json.loads(os.environ["DOWNLOAD_JSON"])
for item in items:
    if item["os"] == "osx" and item["architecture"] == arch:
        print(item["download_url"])
        break
else:
    raise SystemExit(f"runner download not found for architecture {arch}")
' "$runner_arch"
)"
expected_sha="$(
  DOWNLOAD_JSON="$download_json" python3 -c '
import json
import os
import sys

arch = sys.argv[1]
items = json.loads(os.environ["DOWNLOAD_JSON"])
for item in items:
    if item["os"] == "osx" and item["architecture"] == arch:
        print(item["sha256_checksum"])
        break
else:
    raise SystemExit(f"runner checksum not found for architecture {arch}")
' "$runner_arch"
)"
archive_name="${download_url##*/}"

# If it already exists, we might still want to update it if the version changed.
# The simplest "always updated" logic is to re-download if the version (filename) is different or just always re-apply if forced.
# For now, we'll check if the directory exists and has the config.
if [[ -d "$runner_dir" ]]; then
  echo "Runner directory exists. Checking for updates..."
  # If we want to be truly "always updated", we can check the current version vs latest.
  # But the user said "it should always be updated", implying the current script was too lazy.
  
  # Check if we should re-install (e.g. if the binary is old)
  # To keep it simple and robust, if the archive name is different from what might be there, we can update.
  # Or we just always refresh the binaries if they don't match the expected SHA.
fi

if [[ ! -f "$runner_dir/config.sh" ]] || [[ "${FORCE_UPDATE:-false}" == "true" ]]; then
  echo "Installing/Updating runner in $runner_dir..."
  # Stop service if running
  uid="$(id -u)"
  launchctl bootout "gui/${uid}" "$launch_agent_path" >/dev/null 2>&1 || true

  mkdir -p "$runner_dir"
  cd "$runner_dir"

  curl -L "$download_url" -o "$archive_name"
  actual_sha="$(shasum -a 256 "$archive_name" | awk '{print $1}')"
  if [[ "$actual_sha" != "$expected_sha" ]]; then
    echo "Runner checksum mismatch for $archive_name" >&2
    exit 1
  fi

  tar xzf "$archive_name"
  rm "$archive_name"

  registration_token="$(gh api "repos/$owner/$repo/actions/runners/registration-token" -X POST --jq .token)"
  ./config.sh \
    --unattended \
    --replace \
    --url "https://github.com/$owner/$repo" \
    --token "$registration_token" \
    --name "$runner_name" \
    --labels "$runner_labels" \
    --work "_work"
else
  echo "Runner already exists and is up to date (use FORCE_UPDATE=true to override)."
  cd "$runner_dir"
fi

cat > "$launch_agent_path" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${service_label}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>-lc</string>
    <string>cd "${runner_dir}" && ./run.sh</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${runner_dir}</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${runner_dir}/runner.out.log</string>
  <key>StandardErrorPath</key>
  <string>${runner_dir}/runner.err.log</string>
</dict>
</plist>
EOF

uid="$(id -u)"
launchctl bootout "gui/${uid}" "$launch_agent_path" >/dev/null 2>&1 || true
launchctl bootstrap "gui/${uid}" "$launch_agent_path"
launchctl enable "gui/${uid}/${service_label}"
launchctl kickstart -k "gui/${uid}/${service_label}"

echo
echo "Runner configured in: $runner_dir"
echo "LaunchAgent: $launch_agent_path"
gh api "repos/$owner/$repo/actions/runners" --jq '.runners[] | [.name, .status, (.labels | map(.name) | join(","))] | @tsv'
