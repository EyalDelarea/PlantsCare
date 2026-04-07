# Architecture — Balcony Plant Health Dashboard

## 1. Goal
Provide a production-shaped but MVP-friendly architecture for a balcony plant monitoring app with:
- desktop + mobile access
- Hebrew UI / RTL
- photo uploads
- persistent photo history
- AI-assisted plant analysis
- structured logs and watering history

---

## 2. Recommended Stack
## Frontend
**Recommended:** Next.js (React) + TypeScript

Why:
- strong support for responsive UI
- easy routing and component structure
- good ecosystem for auth, forms, and API integration
- good fit for later PWA support
- convenient i18n and RTL setup

### Frontend requirements
- mobile-first design
- RTL/Hebrew typography support
- dashboard, timeline, plant cards, compare view
- upload flow with camera-friendly UX
- polling or live progress for image analysis jobs

## Backend
**Recommended:** FastAPI (Python) or NestJS (Node.js)

Preferred choice for this product: **FastAPI**

Why:
- easy API development
- good fit for AI / image-analysis orchestration
- clean async/background job integration
- good developer experience for an agent-assisted build

## Database
**Recommended:** PostgreSQL

Why:
- strong relational model for plants, logs, photos, analysis, and watering events
- flexible JSON fields where useful
- reliable long-term base

## Object storage
**Recommended options:**
- AWS S3
- Cloudflare R2
- Supabase Storage

Requirement:
- store original photo
- store thumbnail
- keep metadata and links in DB

## Background jobs
**Recommended:** Redis + background worker

Possible implementations:
- FastAPI + Celery/RQ/Arq
- NestJS + BullMQ

Need:
- image analysis jobs
- thumbnail generation
- retry failed jobs

## Auth
MVP options:
- email magic link
- simple email/password
- single-user household mode

Preferred MVP:
- passwordless email magic link or very simple auth

---

## 3. High-Level System Components
1. **Web Frontend**
2. **Backend API**
3. **PostgreSQL database**
4. **Object storage for photos**
5. **AI analysis service / vision model integration**
6. **Background job worker**

---

## 4. Functional Modules
## 4.1 Auth module
Responsibilities:
- sign in / sign out
- session validation
- language preference
- user profile

## 4.2 Balcony configuration module
Responsibilities:
- balcony metadata
- planter definitions
- plant definitions
- plant positions
- care profile mapping

## 4.3 Media module
Responsibilities:
- upload photos
- store metadata
- thumbnail generation
- balcony / planter / plant association
- retrieval for timeline and compare views

## 4.4 Daily log module
Responsibilities:
- create daily log entries
- attach photos
- attach notes
- attach AI results
- store completion state

## 4.5 Watering module
Responsibilities:
- record watering events
- record deep watering / runoff
- support plant or planter targeting
- calculate next attention hints

## 4.6 AI analysis module
Responsibilities:
- queue image analysis
- attach balcony context and plant context
- compare against previous image when relevant
- ask follow-up questions
- store structured analysis and raw response

## 4.7 Notification module
Responsibilities:
- overdue watering indicators
- heat-sensitive plant reminders
- toxicity banner
- missing photo reminders

---

## 5. Suggested API Surface
## Auth
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/me`

## Balcony config
- `GET /api/balcony`
- `GET /api/planters`
- `GET /api/plants`
- `GET /api/plants/:slug`
- `GET /api/plants/:slug/status-history`

## Daily logs
- `GET /api/logs`
- `POST /api/logs`
- `GET /api/logs/:id`

## Watering
- `POST /api/watering-events`
- `GET /api/watering-events`

## Media
- `POST /api/photos/upload-url` or `POST /api/photos`
- `GET /api/photos/:id`
- `GET /api/photos/compare`

## AI analysis
- `POST /api/analyses`
- `GET /api/analyses/:id`
- `POST /api/analyses/:id/followup-answers`

---

## 6. Storage Design
## PostgreSQL entities
- users
- balconies
- planters
- plants
- care_profiles
- daily_logs
- photo_entries
- watering_events
- ai_analyses
- notifications

## Object storage structure example
- `users/{userId}/photos/original/{photoId}.jpg`
- `users/{userId}/photos/thumbs/{photoId}.jpg`

Metadata in DB should include:
- storage key
- mime type
- upload timestamp
- capture timestamp if known
- linked plant / planter / log ids

---

## 7. Analysis Workflow
1. User uploads photo(s).
2. Frontend sends file or requests signed upload URL.
3. Object storage stores original image.
4. Backend creates `photo_entry`.
5. Worker generates thumbnail.
6. Worker queues AI analysis.
7. AI analysis service receives:
   - image
   - plant/planter context
   - relevant care profile
   - relevant prior image if comparison is possible
8. Analysis result is normalized and saved.
9. If follow-up is needed, frontend prompts the user.
10. Final assessment is updated after answers arrive.

---

## 8. AI Prompting / Reasoning Design
The AI layer should always receive:
- the balcony structure
- plant species and position
- plant-specific care notes
- recent watering events
- recent photo history if available
- rules for caution and uncertainty

The AI must output structured JSON-like fields:
- observations
- possible issues
- confidence
- questions_to_ask
- suggested_next_actions
- uncertainty_note

Do not allow freeform “confident sounding” output without structure.

---

## 9. Frontend Information Architecture
## Main routes
- `/dashboard`
- `/planters/:id`
- `/plants/:id`
- `/logs`
- `/logs/:id`
- `/settings`

## Main UI pieces
- balcony map
- plant card
- planter card
- quick upload panel
- timeline list
- compare viewer
- watering action sheet
- analysis result card
- follow-up question card
- persistent safety banner

---

## 10. Hebrew / RTL Requirements
- all UI labels must be translatable
- app should support RTL page direction when Hebrew is active
- cards, drawers, and timeline components must render correctly in RTL
- backend field names stay English
- locale-aware date formatting should support Israeli conventions

---

## 11. Security / Privacy
- private user garden data only
- photos stored in authenticated private storage
- signed URLs or secured backend delivery
- audit-friendly log of analysis events
- avoid storing unnecessary raw personal metadata

---

## 12. What Has Been Built

All of the following are implemented in the current codebase:

- Auth (JWT, bcrypt, seed user)
- Balcony config seed data (4 planters + corner tree + 13 plants)
- Dashboard and balcony map (live data)
- Photo upload + MinIO storage + thumbnail generation
- Daily logs and watering events
- Async AI analysis queue (Redis worker, ollama/gemma4/claude/gemini adapters)
- Plant detail pages with gallery, status history, and analysis state
- Compare view
- Hebrew RTL UI

For what remains to be built, see the roadmap:
`docs/superpowers/specs/2026-04-07-product-roadmap-design.md`

---

## 13. Seed Data Requirement
The app should ship with a seed file that defines the balcony and plants exactly as specified in the PRD, so development starts with real data rather than placeholders.

---

## 14. Source-of-Truth Rule for Coding Agent
When implementation details conflict, prioritize:
1. `PRD_Balcony_Plants_Dashboard.md`
2. `ARCHITECTURE_Balcony_Plants_Dashboard.md`
3. explicit code comments / ADRs added later

