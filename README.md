# Balcony

Hebrew-first balcony plant dashboard for local monitoring, photo logging, watering history, and AI-assisted plant review.

## Current State

- Next.js 14 frontend with RTL Hebrew UI
- FastAPI backend with PostgreSQL, MinIO, Redis, and Celery
- Real backend-backed routes for dashboard, planters, plants, logs, photo upload, watering, and compare flows
- Local-first development setup; not production-hardened
- `gemini` (Google Gemini API) is the default LLM; Ollama (local) and Claude are also supported

> ⚠️ **Security: local development only.** This stack ships with well-known default
> credentials (`minioadmin`/`minioadmin`, Postgres `balcony`/`balcony`, seed user
> `admin`/`balcony123`) and an insecure default `SECRET_KEY`. The backend data API also
> does **not** enforce authentication on a per-request basis. Do **not** expose these
> services to the public internet. If you deploy beyond `localhost`, at minimum: set a
> strong unique `SECRET_KEY`, change every default credential, and keep the ports bound
> to a trusted network only.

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

3. Set `SOURCE_OF_TRUTH_PATH` in `.env` to the absolute host path of your `BalconyPhotos` folder (see [Source of Truth](#source-of-truth) below).

4. Start the full local stack:

```bash
make dev
```

5. Open:

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend health: [http://localhost:8000/health](http://localhost:8000/health)
- MinIO console: [http://localhost:9001](http://localhost:9001)

## Source of Truth

The app is seeded from a local `BalconyPhotos` folder on your machine. The main app reads this folder — it never writes to it. Use the [SOT Manager tool](#sot-manager-tool) to make changes.

### Folder structure

```
BalconyPhotos/
  plants.json          ← plant metadata, watering events, planting dates
  אדנית 1/             ← planter folder
    חרצית/             ← plant folder (matches folder_name in plants.json)
      7.4/             ← date folder (day.month — year is always current)
        photo.jpg
      14.4/
  אדנית 2/             ← more planters follow the same pattern
  עץ/                  ← standalone plant (no planter wrapper)
    7.4/
    14.4/
```

Folders starting with `.` are ignored. Any other unexpected root folder will cause an error at seed time.

### plants.json

Minimal example:

```json
{
  "balcony": { "name": "My Balcony", "location": "Tel Aviv", "orientation": "south" },
  "planters": [
    {
      "folder_name": "אדנית 1",
      "order_index": 1,
      "location_description": null,
      "plants": [
        {
          "folder_name": "חרצית",
          "name_en": "Chrysanthemum",
          "name_he": "חרצית",
          "slug": "chrysanthemum-p1",
          "species": "Chrysanthemum morifolium",
          "position_index": 0,
          "position_label": "ימין",
          "planted_date": "2026-04-04",
          "watering_events": ["2026-04-04", "2026-04-12"]
        }
      ]
    }
  ],
  "standalone_plants": [
    {
      "folder_name": "עץ",
      "name_en": "Tree", "name_he": "עץ",
      "slug": "tree",
      "species": "Olea europaea",
      "position_index": 0,
      "position_label": "מרכז",
      "planted_date": null,
      "watering_events": []
    }
  ]
}
```

- `slug` must be unique across all plants in the file.
- `watering_events` is a list of ISO dates (`YYYY-MM-DD`).
- `planted_date` is ISO or `null`.

### Re-seeding

After editing `plants.json` or adding photos, wipe and re-seed:

```bash
docker compose exec -T backend python -m seed.seed
```

This clears all existing data and reloads from scratch.

## SOT Manager Tool

`tools/sot-manager/` is a standalone Flask app (port 5001) for editing `BalconyPhotos/` without touching the main app or its database. Use it to:

- **Upload photos** — stages them safely in `.staging/`, then lets you assign and confirm them to the right plant/date folder
- **Add plants** — creates the folder and appends the entry to `plants.json` in one step
- **Log watering events** — appends dates to `plants.json` so they persist across reseeds (events stored only in Postgres are wiped on every seed run)

See [`tools/sot-manager/README.md`](tools/sot-manager/README.md) for setup and usage.

## LLM Provider

The default provider is **Gemini** (`gemini-2.0-flash`). Get a free API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), then add it to your `.env`:

```
LLM_PROVIDER=gemini
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-2.0-flash   # optional, this is the default
```

The backend and Celery worker call the LLM; the frontend never does.

### Using Ollama (local, self-hosted)

If you prefer a local model (requires a machine with sufficient RAM/GPU):

```bash
ollama serve
ollama pull gemma4:26b
```

Then set in `.env`:
```
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434   # host-mode
DOCKER_OLLAMA_BASE_URL=http://host.docker.internal:11434  # Docker containers
OLLAMA_MODEL=gemma4:26b
```

### Using Claude

```
LLM_PROVIDER=claude
ANTHROPIC_API_KEY=your-key-here
```

If the LLM is unavailable, photo analysis moves into `error` state but the rest of the app continues to work.

## Local Seed Credentials

The seed user is configurable through `.env`:

- `SEED_USERNAME=admin`
- `SEED_PASSWORD=balcony123`

These credentials are for local development only. The current frontend does not enforce a login screen, but the backend auth API is available.

## Docs

- Current UI/backend integration notes: [docs/frontend-ui-integration-notes.md](docs/frontend-ui-integration-notes.md)
- Current validation baseline: [.ai/SUCCESS_CRITERIA.md](.ai/SUCCESS_CRITERIA.md)
- Security and publishing notes: [SECURITY.md](SECURITY.md)
- Self-hosted GitHub Actions runner setup: [docs/self-hosted-runner.md](docs/self-hosted-runner.md)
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

## CI and PR Checks

GitHub Actions now covers:

- backend unit and API tests
- frontend lint, unit tests, and production build
- database migration and seed smoke validation
- Playwright UI smoke tests against a seeded local stack
- repo hygiene checks for tracked `.env`, key, and local DB files
- Python and JavaScript dependency audits with a documented baseline for current known advisories

The workflows are now configured for a repository-level self-hosted runner on this Mac. Setup details live in [docs/self-hosted-runner.md](docs/self-hosted-runner.md).

Important self-hosted notes:

- install `python3.12` locally on the runner Mac with `brew install python@3.12`
- Node 20 is still provisioned by `actions/setup-node`
- if you want parallel job execution, add a second runner instance on the same Mac with `RUNNER_SUFFIX=2 bash scripts/setup-self-hosted-runner.sh`

## Local Quality Commands

```bash
bash scripts/check-repo-hygiene.sh
docker compose exec -T backend pytest -q
cd frontend && npm run lint
cd frontend && npm run test:unit
cd frontend && npm run build
cd frontend && PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 npm run test:e2e
```

The Playwright smoke suite expects the local frontend and backend to already be running.

## Commands

```bash
make dev
make logs
make down
make purge
```
