# Success Criteria — Current Validation Baseline

This document reflects the current repository state as of `2026-04-07`.
It is the validation checklist that should be used before calling the local stack healthy or before pushing repo updates to a remote.

---

## 1. Infrastructure Boots

| # | Criterion | How to verify |
|---|-----------|---------------|
| 1.1 | All 6 Compose services start | `docker compose up -d postgres redis minio backend worker frontend && docker compose ps` |
| 1.2 | DB migration applies cleanly | `docker compose exec -T backend alembic upgrade head` exits `0` |
| 1.3 | Seed completes with generic local credentials | `docker compose exec -T backend python -m seed.seed` prints the configured seed username/password |
| 1.4 | Backend tests pass in the container environment | `docker compose exec -T backend pytest -q` exits `0` |
| 1.5 | Frontend is reachable | `curl -I http://localhost:3000` returns `200` or `3xx` |

---

## 2. Auth And Entry Behavior

| # | Criterion | How to verify |
|---|-----------|---------------|
| 2.1 | Root redirects to `/dashboard` | `curl -s -o /dev/null -w "%{redirect_url}" http://localhost:3000` contains `/dashboard` |
| 2.2 | Backend auth API returns a JWT for the seed user | `POST /api/auth/login` with `SEED_USERNAME` / `SEED_PASSWORD` returns `access_token` |
| 2.3 | Invalid credentials return `401` | `POST /api/auth/login` with a wrong password returns `401` |
| 2.4 | **Known gap:** Frontend auth UX is not yet implemented | There is no `/login` route — the frontend is accessible without login. This is a known M0 gap (issue #1). Do not treat this as a passing criterion; treat it as a reminder that auth wiring is incomplete. |

---

## 3. Balcony Data — Exact Layout

| # | Criterion | How to verify |
|---|-----------|---------------|
| 3.1 | `GET /api/planters` returns exactly 5 entries | Parse JSON response, `length == 5` |
| 3.2 | Planter order is fixed left-to-right plus corner tree | `order_index` values are `1, 2, 3, 4, 5` |
| 3.3 | `GET /api/plants` returns exactly 13 plants | Parse JSON response, `length == 13` |
| 3.4 | All plants have non-empty Hebrew names | No item has `name_he == null` or `""` |
| 3.5 | Corner tree is `Brachychiton populneus` | A plant with that `species` exists |
| 3.6 | Chrysanthemum toxicity warning is present | Chrysanthemum-related plants expose `toxicity_warning` |

---

## 4. Logs, Photos, And Watering

| # | Criterion | How to verify |
|---|-----------|---------------|
| 4.1 | `POST /api/logs` creates a draft log | Response includes `id`, `date`, and `completion_status` |
| 4.2 | `POST /api/photos` stores the upload and returns proxy URLs | Response includes `storage_key`, `image_url`, and `thumbnail_url` |
| 4.3 | Uploaded photos are retrievable via backend proxy routes | `GET /api/photos/{id}/image` and `/thumbnail` return `200` |
| 4.4 | `PATCH /api/logs/{id}` finalizes a draft log | Response reflects updated summary and completion state |
| 4.5 | `POST /api/watering-events` creates a watering event | Response includes `watered` and `until_runoff` fields |

---

## 5. Analysis Flow

| # | Criterion | How to verify |
|---|-----------|---------------|
| 5.1 | Photo upload creates or updates an `AIAnalysis` row | Upload a photo, then inspect `GET /api/plants/{slug}` for `analysis_id` |
| 5.2 | Analysis status leaves `pending` while the worker is running | Poll `GET /api/analyses/{id}` until state becomes `running`, `done`, or `error` |
| 5.3 | Analysis payload keeps observations and issues separated | `GET /api/analyses/{id}` returns `observations` and `issues` arrays |
| 5.4 | Error state is visible to the frontend | If provider execution fails, `status == "error"` is returned and the UI can retry |
| 5.5 | Retry endpoint re-queues work | `POST /api/analyses/{id}/retry` returns `pending` |

Notes:

- The current frontend polls analysis state and surfaces `pending`, `running`, and `error`.
- `ollama`, `claude`, and `gemini` adapters exist.
- `openai` remains scaffolded and should not be treated as complete.

---

## 6. Frontend UI

| # | Criterion | How to verify |
|---|-----------|---------------|
| 6.1 | `<html>` renders with `dir="rtl"` | Inspect the root DOM attribute |
| 6.2 | Dashboard renders live balcony data | Open `/dashboard` and confirm planter blocks and live statuses |
| 6.3 | Plant detail renders gallery, confidence, and analysis state | Open `/plants/{slug}` |
| 6.4 | New-log page includes immediate photo capture/upload controls | Open `/logs/new` |
| 6.5 | Compare page renders side-by-side images when gallery data exists | Open `/compare?plant={slug}` |
| 6.6 | `npm run build` succeeds | Run in `frontend/` and verify exit `0` |

---

## 7. Publish Readiness

These are blockers for pushing the repo to a shared remote:

1. No `.env` or local secret files are tracked.
2. Root `README.md` exists and describes the actual current stack.
3. Root `SECURITY.md` exists and explains what must not be committed.
4. Root `.gitignore` excludes local env files, build output, logs, keys, and caches.
5. Historical planning docs are not the only source of truth for current runtime behavior.

---

## 8. Definition Of Done For Repository Prep

The repo is ready to push when:

- the local stack boots from the documented commands
- backend tests pass
- frontend build passes
- current docs match the actual runtime behavior
- no local secrets, keys, or build artifacts are staged
