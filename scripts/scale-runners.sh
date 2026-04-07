#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

FORCE_UPDATE=false
TARGET_COUNT=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --force)
      FORCE_UPDATE=true
      shift
      ;;
    [0-9]*)
      TARGET_COUNT=$1
      shift
      ;;
    *)
      echo "Unknown argument: $1"
      echo "Usage: $0 [--force] <target_runner_count>"
      exit 1
      ;;
  esac
done

if [[ -z "$TARGET_COUNT" ]]; then
  echo "Usage: $0 [--force] <target_runner_count>"
  exit 1
fi

echo "Scaling runners to $TARGET_COUNT (Force update: $FORCE_UPDATE)..."

# Infer owner and repo
repo_url="$(git remote get-url origin)"
if [[ "$repo_url" =~ github\.com[:/]([^/]+)/([^/.]+)(\.git)?$ ]]; then
  owner="${BASH_REMATCH[1]}"
  repo="${BASH_REMATCH[2]}"
else
  echo "Could not infer GitHub owner/repo from origin remote: $repo_url" >&2
  exit 1
fi

owner_lc="$(printf '%s' "$owner" | tr '[:upper:]' '[:lower:]')"
repo_lc="$(printf '%s' "$repo" | tr '[:upper:]' '[:lower:]')"
runner_root="$HOME/.local/share/github-runners"
arch="$(uname -m)"
case "$arch" in
  arm64) runner_arch="arm64" ;;
  x86_64) runner_arch="x64" ;;
  *) echo "Unsupported architecture: $arch" >&2; exit 1 ;;
esac

# Function to get service label for a given suffix
get_service_label() {
  local suffix=$1
  local service_suffix=""
  if [[ -n "$suffix" ]]; then
    service_suffix=".$(printf '%s' "$suffix" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9' '-')"
  fi
  echo "com.github.actions.${owner_lc}.${repo_lc}.runner${service_suffix}"
}

# Function to get runner directory for a given suffix
get_runner_dir() {
  local suffix=$1
  local suffix_segment=""
  if [[ -n "$suffix" ]]; then
    suffix_segment="-$suffix"
  fi
  echo "$runner_root/${repo}-macos-${runner_arch}${suffix_segment}"
}

# 1. Scaling up or down?
# Let's check existing runners by looking at launch agents
EXISTING_AGENTS=($(ls ~/Library/LaunchAgents/com.github.actions.${owner_lc}.${repo_lc}.runner*.plist 2>/dev/null || true))
CURRENT_COUNT=${#EXISTING_AGENTS[@]}

echo "Current runners: $CURRENT_COUNT"

if [[ $TARGET_COUNT -gt $CURRENT_COUNT ]]; then
  for (( i=1; i<=TARGET_COUNT; i++ )); do
    suffix=""
    if [[ $i -gt 1 ]]; then
      suffix="$i"
    fi
    
    # If we already have this many and not forcing, we can skip setup-runner for those that exist.
    # But for a true "always updated" we should run setup-runner anyway if force is on.
    
    if [[ $i -gt $CURRENT_COUNT ]] || [[ "$FORCE_UPDATE" == "true" ]]; then
      echo "Configuring runner $i (suffix: '$suffix')..."
      RUNNER_SUFFIX="$suffix" FORCE_UPDATE="$FORCE_UPDATE" bash scripts/setup-self-hosted-runner.sh
    fi
  done
elif [[ $TARGET_COUNT -lt $CURRENT_COUNT ]]; then
  # We need to find which ones to remove.
  # Usually we remove from the highest suffix downwards.
  
  # For simplicity, let's just find all suffixes from 1 to 20 and see which ones exist
  for (( i=20; i>=1; i-- )); do
    suffix=""
    if [[ $i -gt 1 ]]; then
      suffix="$i"
    fi
    
    label=$(get_service_label "$suffix")
    plist="$HOME/Library/LaunchAgents/${label}.plist"
    
    if [[ -f "$plist" ]]; then
      if [[ $CURRENT_COUNT -gt $TARGET_COUNT ]]; then
        echo "Removing runner $i (suffix: '$suffix')..."
        
        # Stop and unload
        uid="$(id -u)"
        launchctl bootout "gui/${uid}" "$plist" || true
        rm "$plist"
        
        # Remove runner directory
        runner_dir=$(get_runner_dir "$suffix")
        
        # Unregister from GitHub
        if [[ -f "$runner_dir/config.sh" ]]; then
          cd "$runner_dir"
          remove_token="$(gh api "repos/$owner/$repo/actions/runners/remove-token" -X POST --jq .token)"
          ./config.sh remove --token "$remove_token" || echo "Warning: Failed to unregister runner from GitHub."
          cd "$ROOT_DIR"
        fi
        
        rm -rf "$runner_dir"
        
        CURRENT_COUNT=$((CURRENT_COUNT - 1))
      fi
    fi
  done
  
  # If we still have some runners and FORCE_UPDATE is true, update the remaining ones
  if [[ "$FORCE_UPDATE" == "true" ]]; then
      for (( i=1; i<=TARGET_COUNT; i++ )); do
        suffix=""
        if [[ $i -gt 1 ]]; then
          suffix="$i"
        fi
        echo "Updating runner $i (suffix: '$suffix')..."
        RUNNER_SUFFIX="$suffix" FORCE_UPDATE="true" bash scripts/setup-self-hosted-runner.sh
      done
  fi
else
  # Same count, check if we need to force update
  if [[ "$FORCE_UPDATE" == "true" ]]; then
      for (( i=1; i<=TARGET_COUNT; i++ )); do
        suffix=""
        if [[ $i -gt 1 ]]; then
          suffix="$i"
        fi
        echo "Force updating runner $i (suffix: '$suffix')..."
        RUNNER_SUFFIX="$suffix" FORCE_UPDATE="true" bash scripts/setup-self-hosted-runner.sh
      done
  else
    echo "No changes needed."
  fi
fi

echo "Done. Current runner status:"
gh api "repos/$owner/$repo/actions/runners" --jq '.runners[] | [.name, .status, (.labels | map(.name) | join(","))] | @tsv'
