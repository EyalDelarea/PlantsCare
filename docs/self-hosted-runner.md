# Self-Hosted Runner

This repo is configured to use a repository-level self-hosted GitHub Actions runner instead of GitHub-hosted runners.

## Why

- avoids GitHub-hosted runner billing for this private repo
- uses the local Mac's CPU / memory directly
- keeps PR checks available even when GitHub-hosted minutes are blocked

## Expected Runner Labels

The workflows target:

- `self-hosted`
- `macOS`
- `ARM64`
- `balcony`

## One-Time Setup On This Mac

From the repo root:

```bash
bash scripts/setup-self-hosted-runner.sh
```

What the script does:

1. detects the `origin` GitHub repo
2. downloads the correct macOS runner package for the local CPU architecture
3. requests a repo-level runner registration token through `gh`
4. configures the runner with the extra label `balcony`
5. installs and starts a user `launchd` agent so the runner stays online

Default runner location:

```text
~/.local/share/github-runners/PlantsCare-macos-arm64
```

## Prerequisites

- GitHub CLI authenticated with repo access
- Docker Desktop available for the DB smoke workflow
- local developer tools already present on the Mac:
  - `python3`
  - `node`
  - `npm`
  - `curl`
  - `tar`

## Workflow Notes

- CI jobs now run on the self-hosted runner using `runs-on: [self-hosted, macOS, ARM64, balcony]`.
- The workflows avoid common local-dev port collisions by using dedicated CI ports.
- Docker Compose CI jobs use unique compose project names:
  - `plantscare-ci-db`
  - `plantscare-ci-ui`

## Verifying Runner Status

List repo runners:

```bash
gh api repos/EyalDelarea/PlantsCare/actions/runners
```

Check the launch agent locally:

```bash
launchctl print "gui/$(id -u)/com.github.actions.eyaldelarea.plantscare.runner"
```

## Logs

Runner logs are written inside the runner directory:

- `runner.out.log`
- `runner.err.log`

## If You Need To Recreate It

Stop and unload the agent:

```bash
launchctl bootout "gui/$(id -u)" "$HOME/Library/LaunchAgents/com.github.actions.eyaldelarea.plantscare.runner.plist"
```

Then remove the runner directory and run the setup script again.
