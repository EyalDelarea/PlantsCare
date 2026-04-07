# Security And Publishing Notes

This repository is intended for local development. Treat all credentials as external configuration and keep them out of git.

## Do Not Commit

- `.env` and any `.env.*` file other than `.env.example`
- API keys or access tokens
- SSH keys, `.pem`, `.key`, `.crt`, or service-account files
- local database dumps, screenshots, or debug logs
- generated build output such as `.next`, `node_modules`, `.venv`, coverage, and caches

## Current Safeguards

- Root [`.gitignore`](.gitignore) ignores local env files, build output, caches, logs, and common key/certificate files.
- Root [`.dockerignore`](.dockerignore) keeps local env files and build artifacts out of Docker build contexts.
- Runtime provider keys in [`.env.example`](.env.example) are blank by default.

## Before Pushing

Run these checks from the repo root:

```bash
git status --short
git ls-files '.env*'
rg -n 'BEGIN .*PRIVATE KEY|AKIA|sk-|xoxb-|API_KEY=' -g '!frontend/package-lock.json'
```

Expected:

- only `.env.example` appears in tracked env files
- no real keys or private material are present

## If A Secret Was Committed

1. Rotate the secret first.
2. Remove it from the working tree.
3. Rewrite git history before sharing the repository more broadly.

For this repo, local Compose defaults such as `minioadmin` and seed credentials are development-only placeholders, not deployable production secrets.
