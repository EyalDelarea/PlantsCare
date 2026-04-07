# Balcony

Hebrew-first balcony plant dashboard for local monitoring, photo logging, watering history, and AI-assisted plant review.

## Current State

- Next.js 14 frontend with RTL Hebrew UI
- FastAPI backend with PostgreSQL, MinIO, Redis, and Celery
- Real backend-backed routes for dashboard, planters, plants, logs, photo upload, watering, and compare flows
- Local-first development setup; not production-hardened
- `ollama` is the default local LLM path; `openai` is still scaffolded but not implemented end-to-end

## Repo Layout

- `frontend/`: Next.js app
- `backend/`: FastAPI app, models, API routes, Celery tasks, seed script, tests
- `docs/`: product notes, UI integration notes, user stories, historical implementation plans
- `.ai/`: original planning and architecture artifacts
- `scripts/`: local dev and reset helpers

## Quick Start

1. Copy the local environment template:

```bash
cp .env.example .env
```

2. Review `.env` and leave provider keys blank unless you actively use them.

3. Start the full local stack:

```bash
make dev
```

4. Open:

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend health: [http://localhost:8000/health](http://localhost:8000/health)
- MinIO console: [http://localhost:9001](http://localhost:9001)

## Local Seed Credentials

The seed user is configurable through `.env`:

- `SEED_USERNAME=admin`
- `SEED_PASSWORD=balcony123`

These credentials are for local development only. The current frontend does not enforce a login screen, but the backend auth API is available.

## Docs

- Current UI/backend integration notes: [docs/frontend-ui-integration-notes.md](docs/frontend-ui-integration-notes.md)
- Current validation baseline: [.ai/SUCCESS_CRITERIA.md](.ai/SUCCESS_CRITERIA.md)
- Security and publishing notes: [SECURITY.md](SECURITY.md)
- Frontend guide: [frontend/README.md](frontend/README.md)
- Backend guide: [backend/README.md](backend/README.md)

Historical note: many files under `docs/superpowers/` and `.ai/` are planning artifacts from earlier implementation phases. Use them as design history, not as the current runtime checklist.

## Publishing Checklist

Before pushing this repo to a remote, verify:

- `.env` is not tracked
- no API keys or private certs were added to the worktree
- `git status --short` only shows intentional source/doc changes
- `make dev` still boots the stack cleanly
- `docker compose exec -T backend pytest -q` still passes
- `npm run build` in `frontend/` still passes

## Commands

```bash
make dev
make logs
make down
make purge
```
