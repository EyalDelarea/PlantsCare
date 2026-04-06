# Success Criteria — Balcony Plant Dashboard MVP

An agent working on this project MUST verify every criterion below before declaring work complete.
Each criterion has a **how to verify** instruction so the agent can confirm it autonomously without asking the user.

---

## 1. Infrastructure boots

| # | Criterion | How to verify |
|---|-----------|---------------|
| 1.1 | All 6 Docker Compose services start without error | `docker compose up --build -d && docker compose ps` — all rows show `running` |
| 1.2 | DB migration applies cleanly | `docker compose exec backend alembic upgrade head` exits 0 and prints no ERROR lines |
| 1.3 | Seed completes | `docker compose exec backend python -m seed.seed` prints `Seed complete.` |
| 1.4 | All backend tests pass | `docker compose exec backend pytest -v` exits 0 with 0 failures |
| 1.5 | Frontend is reachable | HTTP GET `http://localhost:3000` returns 200 or 3xx |

---

## 2. Auth flow

| # | Criterion | How to verify |
|---|-----------|---------------|
| 2.1 | Unauthenticated root redirects to `/login` | `curl -s -o /dev/null -w "%{redirect_url}" http://localhost:3000` contains `/login` |
| 2.2 | Login with `admin` / `balcony123` returns a JWT | `POST /api/auth/login` with those credentials returns `{"access_token": "..."}` |
| 2.3 | Invalid credentials return 401 | `POST /api/auth/login` with wrong password returns HTTP 401 |
| 2.4 | Authenticated root redirects to `/dashboard` | After login, navigating to `/` lands on `/dashboard` |

---

## 3. Balcony data — exact layout

| # | Criterion | How to verify |
|---|-----------|---------------|
| 3.1 | `GET /api/balcony/planters` returns exactly 4 planters + 1 corner entry (Brachychiton) | Parse JSON response — `length == 5` (4 planters + corner tree) |
| 3.2 | Planter order is left-to-right: מיכל 1 → מיכל 2 → מיכל 3 → מיכל 4 | `order_index` fields are 1, 2, 3, 4 in response |
| 3.3 | `GET /api/balcony/plants` returns exactly 13 plants | `length == 13` |
| 3.4 | All 13 plants have a non-empty `display_name_he` | No plant in the response has `display_name_he == null` or `""` |
| 3.5 | Corner tree is Brachychiton populneus | Plant with `species == "Brachychiton populneus"` exists |
| 3.6 | Chrysanthemum plant has `toxicity_warning` set | Plant where name contains "Chrysanthemum" has `toxicity_warning != null` and `!= ""` |

Expected plant count per planter:
- Planter 1: 3 plants (Chrysanthemum, Nasturtium, Spider Plant)
- Planter 2: 3 plants (Spider Plant, Myrtle, Thunbergia)
- Planter 3: 3 plants (Silver Dichondra, Tree-form Myrtle, Green Dichondra)
- Planter 4: 3 plants (Silver Dichondra, Myrtle + Chrysanthemum, Thunbergia)
- Corner: 1 tree (Brachychiton)

---

## 4. Photo upload & storage

| # | Criterion | How to verify |
|---|-----------|---------------|
| 4.1 | `POST /api/photos` with a test image returns 201 and a `storage_key` | Upload any JPEG; response body contains `storage_key` (non-empty string) |
| 4.2 | Photo is stored in MinIO | After upload, MinIO bucket `balcony-photos` contains an object matching `storage_key` |
| 4.3 | Thumbnail is generated | After upload, a thumbnail object exists in MinIO (key typically `thumbs/<storage_key>`) |
| 4.4 | `GET /api/photos?plant_id=<id>` returns the uploaded photo | Response array contains the photo just uploaded |
| 4.5 | PhotoEntry row in DB has `storage_key`, `thumbnail_url`, `mime_type` all non-null | Query DB or inspect GET response |

---

## 5. AI analysis flow

| # | Criterion | How to verify |
|---|-----------|---------------|
| 5.1 | `POST /api/analyses` with a photo ID queues an analysis job and returns `{"id": ..., "status": "pending"}` | Check response shape |
| 5.2 | After ~30 s, `GET /api/analyses/<id>` returns `status == "done"` or `status == "needs_followup"` | Poll until not `pending`; max wait 60 s |
| 5.3 | Response contains `observed_signs` and `suspected_issues` as separate fields | Both fields are present and non-null |
| 5.4 | Response contains `confidence_score` between 0.0 and 1.0 | `0.0 <= confidence_score <= 1.0` |
| 5.5 | Response contains `uncertainty_note` (non-empty) | Field is present and has content |
| 5.6 | When `requires_followup == true`, `follow_up_questions` is a non-empty list | If flag is true, list must have at least 1 item |
| 5.7 | `POST /api/analyses/<id>/followup` with answers returns 200 | Submit answers; response is 200 |
| 5.8 | After followup, a new `PlantStatusHistory` row is created for the plant | DB row exists with `plant_id` matching the analysis |

---

## 6. Logs & watering

| # | Criterion | How to verify |
|---|-----------|---------------|
| 6.1 | `POST /api/logs` creates a daily log and returns it | Response contains `id`, `date`, `completion_status` |
| 6.2 | `GET /api/logs` returns a list including the created log | Created log's `id` appears in list |
| 6.3 | `POST /api/watering-events` creates an event with `watered == true` | Response includes `watered: true` |
| 6.4 | Watering event with `until_runoff == true` is stored correctly | `GET /api/watering-events` contains the event with `until_runoff: true` |

---

## 7. Frontend UI

| # | Criterion | How to verify (Playwright or browser snapshot) |
|---|-----------|---------------|
| 7.1 | Dashboard shows 4 planter cards + corner tree | Page contains 5 distinct planter/tree UI blocks |
| 7.2 | `<html>` element has `dir="rtl"` | Check DOM attribute |
| 7.3 | Hebrew text is visible on dashboard (not English fallback) | At least one element contains Hebrew characters (Unicode range U+05D0–U+05EA) |
| 7.4 | Chrysanthemum toxicity banner is visible and persistent on all pages | A banner element with red/warning styling is present on dashboard, plant page, and log page |
| 7.5 | Status pills render on plant cards | Elements with status label (בריא / דורש מעקב / etc.) are visible |
| 7.6 | Photo upload control is present on new log page | `/logs/new` contains a file input or camera-capture button |
| 7.7 | ConfidenceBar renders when analysis is complete | Analysis card contains a visual confidence indicator element |
| 7.8 | FollowupQuestions renders when `requires_followup == true` | If analysis returns follow-up questions, they appear as form fields |
| 7.9 | Compare view shows two photos side-by-side | `/compare` page has two image elements rendered |
| 7.10 | Navigation works on mobile viewport (375px wide) | No horizontal overflow, nav tabs accessible at bottom or top |

---

## 8. LLM provider switching

| # | Criterion | How to verify |
|---|-----------|---------------|
| 8.1 | `LLM_PROVIDER=claude` loads `ClaudeAdapter` | `GET /health` or unit test confirms adapter name |
| 8.2 | `LLM_PROVIDER=openai` loads `OpenAIAdapter` | Change env var, restart worker, confirm via factory unit test |
| 8.3 | `LLM_PROVIDER=gemini` loads `GeminiAdapter` | Same as above |
| 8.4 | Invalid `LLM_PROVIDER` raises a clear error, not a silent failure | `LLM_PROVIDER=bogus` → factory raises `ValueError` with descriptive message |

---

## 9. Non-negotiables (hard stops)

These are **blockers** — the agent must NOT declare work complete if any of these fail:

1. **Hebrew UI** — if `dir="rtl"` is absent or `he.json` has no content, work is not done.
2. **Balcony layout** — if plant count is wrong or order is wrong, work is not done.
3. **Photo persistence** — if `storage_key` is not stored in DB or MinIO, work is not done.
4. **AI observation/interpretation separation** — if the analysis response has only one combined text field instead of `observed_signs` + `suspected_issues`, work is not done.
5. **Toxicity banner** — if the chrysanthemum warning banner is not present and persistent, work is not done.
6. **All backend tests pass** — if `pytest` exits non-zero, work is not done.

---

## 10. Definition of done

The agent may stop and declare the MVP complete **only when**:
- All criteria in sections 1–9 are verified ✅
- No backend test is failing
- `docker compose up` starts cleanly from a cold clone (no manual steps beyond `cp .env.example .env`)
- The seed user `admin` / `balcony123` can log in and see the balcony dashboard with Hebrew text and the toxicity banner

**The agent must not ask the user for confirmation on any item that can be verified by running a command or inspecting a file.**
