# Backend

FastAPI backend for the Balcony dashboard. It provides balcony data, logs, watering history, photo upload/storage, and async AI analysis orchestration.

## Stack

- FastAPI
- SQLAlchemy 2
- Alembic
- PostgreSQL
- MinIO via `boto3`
- Redis + Celery
- optional LLM adapters for `ollama`, `claude`, `gemini`, and scaffolded `openai`

## Main Modules

- `app/main.py`: FastAPI app and router registration
- `app/api/`: HTTP routes
- `app/models/`: SQLAlchemy models
- `app/schemas/`: API response/request models
- `app/tasks/`: Celery tasks for thumbnails and analysis
- `app/llm/`: provider adapters and prompt parsing
- `app/services/storage.py`: MinIO/S3 wrapper
- `seed/seed.py`: source-of-truth seed driver
- `seed/loader.py`: parses `plants.json`, walks the folder tree, and uploads photos to MinIO

## API Surface In Use

- `GET /health`
- `GET /api/balcony`
- `GET /api/planters`
- `GET /api/plants`
- `GET /api/plants/{slug}`
- `GET /api/plants/{slug}/status-history`
- `GET /api/logs`
- `GET /api/logs/{id}`
- `GET /api/watering-events`
- `GET /api/analyses/{id}`
- `POST /api/auth/login`
- `GET /api/me`
- `POST /api/photos`
- `PATCH /api/logs/{id}`
- `POST /api/logs`
- `POST /api/watering-events`
- `POST /api/analyses/{id}/retry`

## Local Development

The normal repo flow uses Docker Compose from the repository root.

If you want to work from `backend/` directly, install dependencies and run:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Database And Seed

Apply migrations:

```bash
alembic upgrade head
```

Set the source-of-truth path first:

```bash
export SOURCE_OF_TRUTH_PATH=/Users/youruser/Desktop/BalconyPhotos
```

Then seed from the local folder structure:

```bash
python -m seed.seed
```

The local seed credentials are configurable through environment variables:

- `SEED_USERNAME`
- `SEED_PASSWORD`
- `SOURCE_OF_TRUTH_PATH`

Defaults from the repo template are:

- `admin`
- `balcony123`
- `/Users/youruser/Desktop/BalconyPhotos` (example only; set your own local path)

## Tests

From `backend/`:

```bash
pytest -q
```

From the repo root, the Docker-verified path is:

```bash
docker compose exec -T backend pytest -q
```

## LLM Notes

- `ollama` is the default local provider path in the repo config.
- In the normal repo setup, `ollama` should run on the host machine, not in a container.
- The backend API and the Celery worker call Ollama; the frontend does not.
- `claude` and `gemini` adapters are implemented.
- `openai` is still scaffolded and should not be treated as production-ready.
- Async analysis depends on the `worker` service being up.

## Running Ollama Locally

Recommended local setup:

```bash
ollama serve
ollama pull gemma4:26b
ollama list
```

Why the repo uses host Ollama instead of a Dockerized Ollama container:

- better use of host CPU / GPU / unified memory
- fewer container-level resource bottlenecks during analysis
- simpler local model management

Environment behavior:

- `OLLAMA_BASE_URL` is for host-mode backend runs, usually `http://localhost:11434`
- `DOCKER_OLLAMA_BASE_URL` is for Docker Compose containers, usually `http://host.docker.internal:11434`
- `OLLAMA_MODEL` selects the model name the adapters will request

With the default repo setup, `docker-compose.yml` passes `DOCKER_OLLAMA_BASE_URL` into the backend and worker containers as their runtime `OLLAMA_BASE_URL`.

Typical local flow from the repo root:

```bash
make dev
curl http://localhost:8000/health
```

Then upload a plant photo or retry an analysis from the UI. If Ollama is unavailable, analysis may be created but end in `error`.

## Current Caveats

- The backend auth API exists, but the frontend session/login UX is not finished.
- Analysis state can end in `error` if the configured provider is unavailable or fails.
- The backend is suitable for local/private development, not for direct public deployment without further hardening.
