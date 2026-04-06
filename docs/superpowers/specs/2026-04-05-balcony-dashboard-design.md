# Balcony Plant Health Dashboard — Design Spec
_Date: 2026-04-05_

## 1. Project Summary

A bilingual (Hebrew-first, RTL) plant health dashboard for a private south-facing balcony in Tel Aviv. Single-user, local Docker Compose deployment. Supports photo uploads, watering logs, AI-assisted plant health analysis (provider-agnostic), and a persistent visual history of each planter and plant.

---

## 2. Decisions Log

| Decision | Choice | Rationale |
|---|---|---|
| Frontend | Next.js 14 + TypeScript + Tailwind | RTL/i18n support, mobile-first, strong ecosystem |
| Backend | FastAPI (Python) | Async-native, clean AI orchestration, easy background job integration |
| Database | PostgreSQL 16 | Relational model fits plant/planter/log hierarchy |
| Background jobs | Celery + Redis | Battle-tested, retry support, already uses Redis |
| Object storage | MinIO (S3-compatible) | Local Docker, S3 API-compatible for easy future migration |
| Auth | Username/password (bcrypt + JWT) | Single user, no email dependency |
| AI | Provider-agnostic LLM adapter | Swappable via `LLM_PROVIDER` env var |
| Deployment | Docker Compose (local machine) | Personal use, full control |

---

## 3. Architecture

### Services (Docker Compose)

| Service | Port | Description |
|---|---|---|
| `frontend` | 3000 | Next.js app |
| `backend` | 8000 | FastAPI app |
| `worker` | — | Celery worker (same image as backend) |
| `postgres` | 5432 | PostgreSQL 16 |
| `redis` | 6379 | Celery broker + result backend |
| `minio` | 9000 / 9001 | MinIO object storage + console |

### Repository Structure

```
balcony/
├── docker-compose.yml
├── frontend/          # Next.js 14 app
│   ├── src/
│   │   ├── app/       # App router pages
│   │   ├── components/
│   │   ├── lib/
│   │   └── types/
│   └── public/
├── backend/           # FastAPI app
│   ├── app/
│   │   ├── api/       # Route handlers
│   │   ├── models/    # SQLAlchemy models
│   │   ├── schemas/   # Pydantic schemas
│   │   ├── services/  # Business logic
│   │   ├── tasks/     # Celery tasks
│   │   └── llm/       # LLM adapter layer
│   ├── alembic/       # DB migrations
│   └── seed/          # Balcony seed data
└── .ai/               # PRD + Architecture docs
```

---

## 4. Data Model

### Core entities (PostgreSQL)

**users** — id, username, hashed_password, created_at

**balconies** — id, name, location, orientation, user_id

**planters** — id, balcony_id, name, order_index, location_description, notes, ai_notes (JSONB string array)

**plants** — id, slug (VARCHAR UNIQUE — e.g. "white-chrysanthemum"), planter_id, position_index, position_label (Hebrew: ימין/מרכז/שמאל/פינה), name_en, name_he, species, care_profile_id, toxicity_warning, active, ai_monitoring_rules, soil_moisture_pct (INT nullable), sun_hours (FLOAT nullable)
_`slug` is used as the route param in `/api/plants/:slug` and must exactly match the FE mock-data IDs._

**care_profiles** — id, species, light (short string, e.g. "שמש מלאה"), watering (short string), heat (short string), toxicity (short string), notes (JSONB string array), followup_question_templates (JSONB), source_version

**daily_logs** — id, user_id, date, summary, user_notes, temperature_c (integer, manual), completion_status, created_at
_Many-to-many with plants via `daily_log_plants` join table (for ActivityLogRecord.plantIds)._

**daily_log_plants** — daily_log_id (FK), plant_id (FK) — join table

**photo_entries** — id, daily_log_id (nullable FK), plant_id (nullable FK), planter_id (nullable FK), storage_key, image_url, thumbnail_url, mime_type, capture_date, view_type, uploaded_at

**watering_events** — id, user_id, date, plant_id (nullable FK), planter_id (nullable FK), daily_log_id (nullable FK), watered, until_runoff, notes

**ai_analyses** — id, daily_log_id (nullable FK), plant_id (nullable FK), planter_id (nullable FK), ai_summary (TEXT), observations (JSONB string array), issues (JSONB string array), confidence_score (FLOAT), recommended_action (TEXT), uncertainty (TEXT), requires_followup, raw_response, status (pending/processing/pending_followup/done/failed), created_at

**analysis_photos** — analysis_id (FK), photo_entry_id (FK) — many-to-many join table

**followup_answers** — id, analysis_id (FK), question_text, answer_text, answered_at

**plant_status_history** — id, plant_id (FK), status (Hebrew string e.g. "חיוני"), label (short Hebrew label e.g. "איזון טוב"), note (longer text), tone (primary/secondary/tertiary), date, source (ai/manual)
_Created automatically after each completed AI analysis, or manually when user sets status._

**notifications** — id, user_id, type, message, read, created_at

### API Response Aggregation

`GET /api/plants/:slug` returns a rich aggregate:
- `id` = plant slug (string)
- `status` = latest PlantStatusHistory.status (Hebrew)
- `lastWatered` = latest WateringEvent.date for this plant
- `aiSummary`, `observations`, `issues`, `recommendedAction`, `confidence`, `uncertainty` = from latest completed AIAnalysis
- `image` = latest PhotoEntry.image_url, `gallery` = last 3 PhotoEntry.image_url (ordered by capture_date desc)
- `timeline` = PlantStatusHistory records (date, label, note, tone), ordered by date desc
- `metrics` = { temperatureC: from latest DailyLog.temperature_c, soilMoisture: plant.soil_moisture_pct, sunHours: plant.sun_hours }
- `careProfile` = { light, watering, heat, toxicity, notes } from CareProfile
- `location` = computed: `"{planter.title} · עמדה {plant.position_label}"`

`GET /api/planters/:id` computes:
- `moistureLabel` = Hebrew string computed from average soil_moisture_pct of plants in planter
- `nextWatering` = Hebrew string (e.g. "היום בערב") computed from watering schedule

---

## 5. LLM Adapter Layer

Single Python interface `LLMAdapter` in `backend/app/llm/`:

```python
class LLMAdapter(Protocol):
    async def analyze_plant_image(self, request: AnalysisRequest) -> AnalysisResult: ...
```

Implementations: `ClaudeAdapter`, `OpenAIAdapter`, `GeminiAdapter`

Selected via `LLM_PROVIDER` env var (`claude` / `openai` / `gemini`). API key passed via corresponding env var (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`).

`AnalysisRequest` includes: image bytes, plant context, care profile, recent watering events, prior image bytes (nullable), prior image date (nullable).

`AnalysisResult` includes: observed_signs (str), suspected_issues (list[str]), confidence_score (float 0–1), follow_up_questions (list[str]), recommended_actions (list[str]), uncertainty_note (str).

---

## 6. Photo Upload + AI Analysis Flow

1. User uploads photo(s) — `POST /api/photos` (multipart)
2. FastAPI stores originals in MinIO, creates `photo_entry` records in DB
3. Enqueues Celery tasks: `generate_thumbnail` + `run_ai_analysis`
4. Worker generates thumbnail → stores in MinIO → updates `photo_entry.thumbnail_url`
5. Worker fetches plant context + care profile + most recent prior photo
6. Worker calls LLM adapter → saves `ai_analysis` record
7. If `requires_followup=true`, status stays `pending_followup`
8. Frontend polls `GET /api/analyses/:id` every 3s until status is `done` or `pending_followup`
9. User answers follow-up questions → `POST /api/analyses/:id/followup`
10. Worker runs final assessment → updates `ai_analysis` to `done`
11. `plant_status_history` record created from final assessment

---

## 7. API Surface

### Auth
- `POST /api/auth/login` — returns JWT
- `POST /api/auth/logout`
- `GET /api/me`

### Balcony config (read-only, seeded)
- `GET /api/balcony`
- `GET /api/planters`
- `GET /api/plants`
- `GET /api/plants/:slug` — slug is string (e.g. "white-chrysanthemum"), not integer id

### Daily logs
- `GET /api/logs` — paginated
- `POST /api/logs`
- `GET /api/logs/:id`
- `PATCH /api/logs/:id`

### Watering
- `POST /api/watering-events`
- `GET /api/watering-events`

### Photos
- `POST /api/photos` — multipart upload
- `GET /api/photos/:id`
- `GET /api/photos/compare?plant_id=&date_a=&date_b=`

### AI Analysis
- `GET /api/analyses/:id`
- `POST /api/analyses/:id/followup` — submit follow-up answers

### Plant status
- `GET /api/plants/:slug/status-history`

---

## 8. Frontend Routes & UI

### Routes
- `/` → redirect to `/dashboard`
- `/dashboard` — overview, balcony map, stats, alerts, quick actions
- `/planters/:id` — planter detail, plants list
- `/plants/:id` — plant card, care profile, photo history, status history, AI notes
- `/logs` — daily log timeline
- `/logs/:id` — single log entry
- `/logs/new` — create log + upload photos
- `/compare?plant_id=` — side-by-side photo comparison
- `/settings` — auth, LLM provider config display

### Key UI components
- `BalconyMap` — 4 planters + corner tree, clickable, health dots per plant
- `PlantCard` — name, status pill, care chips, last watering, AI summary, confidence bar
- `PhotoUploader` — camera-friendly, multi-file, drag-drop, progress
- `AnalysisResult` — observations, suspected issues, confidence, uncertainty note
- `FollowupQuestions` — button-answer UI, progress indicator
- `PhotoCompareSplit` — side-by-side with date labels
- `WateringSheet` — planter/plant selector, deep watering toggle
- `HeatwaveBanner` — persistent when heatwave mode active
- `ToxicityBanner` — persistent red banner (chrysanthemum dog safety)
- `StatusHistoryTimeline` — per-plant health trend
- `NotificationList` — alerts for overdue watering, heat stress, etc.

### Hebrew / RTL
- `<html dir="rtl" lang="he">`
- Tailwind `rtl:` variants for directional spacing/borders
- `next-intl` for translations (Hebrew primary, English fallback)
- All user-facing strings in `messages/he.json`

---

## 9. Seed Data

A `backend/seed/seed.py` script populates:
- 1 user (configurable via env)
- 1 balcony (Tel Aviv, south-facing)
- 4 planters (correct order, ids "1"–"4") + corner tree special case (planter_id "tree")
- 13 plants with exact slugs matching FE mock-data (see below)
- 8 care profiles (one per species)
- Chrysanthemum toxicity warnings pre-set

### Exact plant slugs (must match FE mock-data IDs):
| Slug | Hebrew | Planter | Position |
|---|---|---|---|
| `white-chrysanthemum` | חרצית לבנה | 1 | ימין |
| `nasturtium` | כובע הנזיר | 1 | מרכז |
| `spider-plant-1` | ירקה | 1 | שמאל |
| `spider-plant-2` | ירקה | 2 | ימין |
| `myrtle` | הדס | 2 | מרכז |
| `black-eyed-susan-1` | סוזי שחורת העין | 2 | שמאל |
| `silver-dichondra` | דיכונדרה כסופה | 3 | ימין |
| `tree-form-myrtle` | הדס מעוצב | 3 | מרכז |
| `green-dichondra` | דיכונדרה ירוקה | 3 | שמאל |
| `silver-dichondra-2` | דיכונדרה כסופה | 4 | ימין |
| `colorful-chrysanthemum-myrtle` | הדס + חרצית צבעונית | 4 | מרכז |
| `black-eyed-susan-2` | סוזי שחורת העין | 4 | שמאל |
| `corner-tree` | ברכיקיטון | tree | פינה |

---

## 10. Balcony Configuration (locked from PRD)

### Planter 1 (far left)
- A: White Chrysanthemum / כריזנתמה לבנה
- B: Nasturtium / כובע הנזיר
- C: Spider Plant / עכביש

### Planter 2
- A: Spider Plant / עכביש
- B: Myrtle / הדס
- C: Black-Eyed Susan Vine / סוזי שחורת העין

### Planter 3
- A: Silver Dichondra / דיכונדרה כסופה
- B: Tree-form Myrtle / הדס עצי
- C: Green Dichondra / דיכונדרה ירוקה

### Planter 4 (far right)
- A: Silver Dichondra / דיכונדרה כסופה
- B: Myrtle + colorful Chrysanthemum / הדס + כריזנתמה צבעונית
- C: Black-Eyed Susan Vine / סוזי שחורת העין

### Corner tree
- Brachychiton populneus / ברכיקיטון

---

## 11. MVP Scope

### Included
- Auth (username/password, JWT)
- Dashboard with balcony map
- Plant + planter detail pages
- Photo upload + MinIO storage
- Photo history + comparison view
- Daily logs + watering events
- Celery AI analysis pipeline
- Follow-up question flow
- Plant status history
- Hebrew UI + RTL
- Persistent safety banners (toxicity, heatwave)
- Seed data for exact balcony

### Deferred
- Push notifications
- Weather API integration
- Multi-user support
- Treatment protocols library
- Advanced disease reference

---

## 12. Implementation Order

1. Docker Compose + project scaffold
2. Backend: models, migrations, seed data
3. Backend: auth (JWT)
4. Backend: balcony config endpoints
5. Backend: photo upload + MinIO
6. Backend: Celery + thumbnail task
7. Backend: LLM adapter layer + analysis task
8. Backend: daily logs + watering endpoints
9. Backend: follow-up answers + status history
10. Frontend: Next.js setup + i18n + RTL
11. Frontend: auth pages
12. Frontend: dashboard + balcony map
13. Frontend: plant + planter pages
14. Frontend: photo upload flow
15. Frontend: AI analysis result + follow-up UI
16. Frontend: logs timeline + compare view
17. Frontend: notifications + banners
18. End-to-end testing + PRD compliance review

---

## 13. Non-Negotiables (from PRD)

- Balcony layout and plant order must be exact
- AI must separate observation from interpretation
- AI must ask follow-up questions instead of guessing
- AI must never claim disease certainty from a photo alone
- Hebrew UI and RTL are mandatory throughout
- Photo storage is mandatory (no ephemeral uploads)
- Chrysanthemum dog toxicity warning must be persistent
