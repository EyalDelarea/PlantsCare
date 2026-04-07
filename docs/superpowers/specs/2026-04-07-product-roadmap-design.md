# Product Roadmap — Balcony Plant Health Dashboard

_Created: 2026-04-07_
_Status: Approved by product owner_

---

## Purpose

This document is the living product roadmap for the Balcony Plant Health Dashboard. It is written for both the product owner (Eyal) and AI coding agents. Any agent picking up an issue from this roadmap should read this document in full before starting work.

This roadmap uses GitHub Milestones as the organizing unit. Each milestone has a clear goal, a done condition, and a set of user stories that can be assigned as individual GitHub issues and executed in parallel by different agents.

---

## System Constraints (Read Before Every Task)

These constraints apply across all milestones and must not be violated:

- **Garden structure is fixed by design.** The 4 planters + 1 corner tree + 13 plants are hardcoded. No modularity, multi-user, or dynamic garden configuration is in scope until explicitly planned in a future milestone.
- **AI provider is local ollama with gemma4.** OpenAI is scaffolded but not a priority. Claude and Gemini adapters also exist. Do not prioritize OpenAI work unless a milestone issue explicitly calls for it.
- **Hebrew UI with RTL is mandatory.** All user-facing text must support Hebrew. Layout must render correctly in RTL. Backend field names stay in English.
- **AI must be cautious.** It separates observation from interpretation, asks follow-up questions rather than guessing, and never claims diagnosis certainty from a single image.
- **Mobile-first.** All UI work must be tested at phone viewport width. Daily check-in flows must be fully usable on a phone.
- **Source of truth for plant data:** `.ai/PRD_Balcony_Plants_Dashboard.md` — plant list, care logic, balcony layout.
- **Source of truth for architecture:** `.ai/ARCHITECTURE_Balcony_Plants_Dashboard.md`
- **Validation checklist:** `.ai/SUCCESS_CRITERIA.md`

---

## Current State (as of 2026-04-07)

### What is working
- Backend: auth (JWT), plants/planters CRUD, photo upload, daily logs, watering events, async AI analysis (ollama/gemma4/claude/gemini adapters), background worker (Redis + worker container)
- Frontend: dashboard, `/plants`, `/plants/[id]`, `/planters`, `/planters/[id]`, `/logs`, `/logs/new`, `/compare`, `/settings` — all live-backed except settings
- Hebrew RTL UI with Mediterranean design system (terracotta, stone, olive)
- Docker Compose stack with postgres, redis, minio, backend, worker, frontend

### What is mocked or incomplete
- Frontend auth UX: JWT exists on the backend but the frontend has no login flow
- Settings page: placeholder, not wired to real data
- Shell/balcony title: still pulled from mock data
- Follow-up answer submission: backend route exists, frontend is not wired
- OpenAI adapter: scaffolded, not complete
- No backdating on logs or watering events
- No `planted_at` field on plants
- No historical photo entry with capture date

### Key files for agents
- `backend/app/main.py` — FastAPI app entry
- `backend/app/api/` — all API routes
- `backend/app/models/` — SQLAlchemy models
- `backend/app/services/` — analysis service, storage service
- `backend/app/tasks/` — background job tasks
- `frontend/app/` — Next.js pages
- `frontend/lib/api.ts` — all frontend API calls
- `frontend/lib/types.ts` — shared TypeScript types
- `frontend/lib/mock-data.ts` — remaining mock content (shrink this file toward zero)
- `docs/frontend-ui-integration-notes.md` — what is wired vs mocked

---

## Milestone Overview

| Milestone | Theme | Done condition summary |
|-----------|-------|----------------------|
| **M0** | Close the gaps | Stack boots clean, no mocks in primary flows, auth works, historical entry works |
| **M1** | Daily habit | Mobile check-in loop is smooth, AI reviews on upload, progress visible |
| **M2** | Smart garden | AI compares photos, uses plant profiles, surfaces alerts |
| **M3** | Plant intelligence | Rich knowledge base, per-plant chat with history context |

---

## M0: Close the Gaps — "It actually works"

**Goal:** Remove all known breakage, placeholder content, and scaffolded stubs. Ensure the app can record historical events (past dates, past photos, past watering) so there is no loss of context when the user starts using it after planting.

**Done condition:** I can open the app, pick a date 3 days ago, log that I planted a new plant, attach a photo taken that day, mark a watering event for that date, add a note — and see it all correctly in the history timeline. Auth works end-to-end. No mocks in the primary UI.

### User Stories

#### M0-1: Frontend auth UX
**As a user, I can log in and stay logged in across sessions.**

Context: The backend already issues JWTs via `POST /api/auth/login`. The frontend has no login page and no session management. The seed user credentials come from `.env` (SEED_USERNAME / SEED_PASSWORD).

Acceptance criteria:
- A `/login` page exists and calls `POST /api/auth/login`
- The JWT is stored in a secure cookie or localStorage
- Protected routes redirect to `/login` if no valid session
- After login the user lands on `/dashboard`
- `/api/me` is called on app load to validate the session
- Hebrew labels on the login page

#### M0-2: Remove shell mock data
**As a user, the app shows real balcony and title data everywhere — no placeholder text.**

Context: `frontend/lib/mock-data.ts` still provides the top-level balcony title and app-shell metadata used in `components/shell/app-shell.tsx`. This should come from `GET /api/balcony`.

Acceptance criteria:
- App shell title and subtitle come from the backend balcony response
- `mock-data.ts` no longer exports shell/balcony metadata
- No visible "placeholder" or hardcoded Hebrew strings for core layout

#### M0-3: Wire settings page
**As a user, the settings page shows real system information — not placeholder cards.**

Context: `/settings` is currently a presentation placeholder. It should show at minimum: logged-in user info (from `GET /api/me`), current AI provider (from config), and basic stack status.

Acceptance criteria:
- User profile section shows real name/email from `/api/me`
- AI provider name is displayed (read from backend config or a `/api/settings` endpoint)
- No mock imports in the settings page component

#### M0-4: Backdated log creation
**As a user, I can create a log for any past date, not just today.**

Context: `POST /api/logs` currently defaults to today. The backend `DailyLog` model has a `date` field. The frontend log creation form at `/logs/new` has no date picker.

Acceptance criteria:
- `/logs/new` shows a date picker that defaults to today but can be changed to any past date
- `POST /api/logs` accepts an explicit `date` parameter
- The created log appears in the timeline under the correct date
- If a log already exists for the selected date, the UI shows it and offers to open or append to it — multiple logs per day are allowed but the user is warned to avoid accidental duplicates

#### M0-5: Historical photo upload with capture date
**As a user, I can attach photos I took on a past date to a historical log, and the photo records that original capture date.**

Context: `POST /api/photos` creates a `photo_entry`. The model has a `capture_date` field. The upload UI at `/logs/new` does not expose this field.

Acceptance criteria:
- When creating or editing a backdated log, the photo upload shows a "date taken" field (defaults to the log date)
- `photo_entry.capture_date` is set from this field, not from upload time
- The plant photo timeline sorts by `capture_date`, not `uploaded_at`

#### M0-6: Backdated watering events
**As a user, I can record a watering event with the actual date it happened.**

Context: `POST /api/watering-events` does not currently accept a custom date. The frontend watering action sheet sends today's date.

Acceptance criteria:
- Watering event creation (both inline in check-in and from the log form) accepts a custom date
- Watering history timeline shows the correct past date
- Date defaults to today but can be changed

#### M0-7: Plant start date (planted_at)
**As a user, I can record when a plant was bought and planted.**

Context: The `Plant` model does not have a `planted_at` field. This is needed for context in AI analysis (age of plant) and for the history timeline start point.

Acceptance criteria:
- `planted_at` (nullable date) added to the `Plant` model and migration
- Plant detail page shows "planted on [date]" when set
- Can be set from the plant detail page or during historical log creation
- AI analysis prompt includes plant age when `planted_at` is set

#### M0-8: Free-form notes and optional fields on historical logs
**As a user, I can add notes and record extra events (fertilized, repotted, observed something) to any log.**

Context: `DailyLog` has a `user_notes` field. There is no structured way to record one-off events like "fertilized", "repotted", "added new plant", "treated for pests".

Acceptance criteria:
- Log creation/edit form has a free-text notes field (already exists — ensure it is prominent)
- A set of optional event tags exists: fertilized, repotted, treated for pests, new plant added, pruned — stored as a JSON array on the log
- Tags render as small badges in the log timeline view
- These tags are passed as context to the AI analysis prompt for that log

#### M0-9: Harden async analysis error state
**As a user, if an AI analysis fails I can see the error clearly and retry it.**

Context: The async analysis flow exists. The frontend polls analysis state. Error handling exists in the backend but the frontend error display and retry path needs hardening.

Acceptance criteria:
- When analysis `status == "error"`, the plant detail page shows a clear error message (not a spinner)
- A "retry" button calls `POST /api/analyses/{id}/retry`
- After retry the UI returns to polling state
- Worker logs the error reason; the frontend shows a simplified Hebrew error message

---

## M1: Daily Habit — "I use it every day"

**Goal:** The mobile check-in loop becomes smooth, fast, and complete. Photo uploads immediately, AI reviews right away, you answer one question if needed, mark watering, and move to the next plant — all without leaving the flow.

**Done condition:** On a phone, I open the app, go through all 4 planters and the tree, upload a photo per plant, get an AI review per photo, answer one follow-up, mark one watering — all in a single flow without hitting a dead end or waiting for a full-page reload.

### User Stories

#### M1-1: Plant-by-plant check-in flow
**As a user, I can move through the balcony plant by plant in a single continuous flow.**

Context: The current `/logs/new` page is a general log creation form. The user needs a guided flow: choose planter → choose plant → capture photo → get review → continue to next plant.

Acceptance criteria:
- A dedicated check-in flow (can be `/logs/new` redesigned or a new `/checkin` route)
- Navigation: planter selector → plant selector → photo capture → review → "next plant" or "done"
- State persists across plants in the same session (draft log accumulates)
- "Done" finalizes the log and returns to dashboard
- Fully usable at 390px viewport width

#### M1-2: Immediate photo upload on capture
**As a user, my photo is saved to the backend the moment I capture or select it — not when I tap send.**

Context: The current flow uploads photos on form submit. Photos should upload immediately so they are never lost if the user closes the app mid-flow.

Acceptance criteria:
- Photo upload triggers on file selection / camera capture
- Uploaded photo appears in the UI within the flow immediately (thumbnail shown)
- The `photo_entry` row exists in the DB before the log is finalized
- If the user abandons the flow, photos are still stored (as orphaned entries that get linked on finalize)

#### M1-3: Instant AI review after photo upload
**As a user, I get an AI review immediately after my photo uploads — not after I submit the whole log.**

Context: Currently analysis is queued after the log is finalized. It should be queued immediately after `photo_entry` is created, so the review can appear while the user is still in the flow.

Acceptance criteria:
- Analysis job is queued as soon as `photo_entry` is created
- The check-in flow polls the analysis status for the current photo
- When analysis is ready, the review panel appears inline
- If analysis is still running, a subtle loading indicator is shown (not a blocking spinner)
- Analysis result is displayed before the user moves to the next plant

#### M1-4: Inline follow-up question answering
**As a user, I can answer a follow-up question from the AI without leaving the check-in flow.**

Context: The backend has a follow-up answers endpoint. The frontend is not wired. This is the core of the "cautious AI" behavior from the PRD.

Acceptance criteria:
- If `analysis.follow_up_questions` is non-empty, the review panel shows the first question
- User can type or tap a short answer inline
- Answer is submitted to `POST /api/analyses/{id}/followup-answers`
- AI re-runs or updates its assessment after the answer
- Only one follow-up question is shown at a time
- The answer box is keyboard-friendly on mobile (no layout breakage when soft keyboard opens)

#### M1-5: "Take another photo" prompt
**As a user, if the AI needs a better angle I am prompted clearly and can capture another photo without going back.**

Context: The PRD requires the AI to request a better image when quality is insufficient. This needs a clear, actionable UI path.

Acceptance criteria:
- If analysis result includes a "request better photo" signal, a distinct CTA appears: "צלם זווית נוספת" (Take another angle)
- Tapping it opens the camera/file picker without navigating away
- The new photo uploads immediately and triggers a new analysis
- Both photos are linked to the same log and plant

#### M1-6: Inline watering during check-in
**As a user, I can mark "I watered this plant today" inline during the check-in flow.**

Context: Currently watering is a separate action. During a check-in the user should be able to mark watering without leaving.

Acceptance criteria:
- Each plant step in the check-in shows a "watered today" toggle
- Toggling it creates a `watering_event` immediately (with today's date, or the log date if backdated)
- The toggle state persists if the user navigates back within the flow
- Watering events are visible in the history after the session ends

#### M1-7: Mobile-optimized check-in UI
**As a user, the entire check-in flow works without frustration on a phone.**

Context: Mobile polish requirement from the PRD and stated as a top-2 pain point.

Acceptance criteria:
- All interactive elements are reachable with one thumb (bottom-of-screen for primary actions)
- No horizontal scrolling at 390px
- Soft keyboard does not cover the active input
- Camera capture is the default (not file picker) on mobile
- Review panel scrolls independently from the action bar

#### M1-8: Plant photo timeline
**As a user, I can see all photos for a plant in chronological order on the plant detail page.**

Context: The plant detail page has a gallery. It should clearly show progression over time — every logged photo in order, with the date.

Acceptance criteria:
- Plant detail page has a timeline/gallery section showing all `photo_entries` sorted by `capture_date`
- Each photo shows its date label
- Tapping a photo opens a full-screen view
- The timeline loads efficiently even with 30+ photos (pagination or lazy load)

#### M1-9: Plant status trend
**As a user, I can see whether a plant is trending better, stable, or declining based on AI analysis history.**

Context: Each `AIAnalysis` has a `confidence_score` and `suspected_issues`. A simple trend can be derived from the last 5–7 analyses.

Acceptance criteria:
- Plant detail page shows a simple trend indicator: improving / stable / declining (in Hebrew)
- Derived from the last N analyses (N configurable, default 5)
- If fewer than 2 analyses exist, no trend is shown (not enough data)
- The trend label updates after each new analysis

#### M1-10: Dashboard "last checked" indicators
**As a user, the dashboard shows which plants I haven't checked recently.**

Context: Dashboard currently shows plant status. It should also surface recency: when was the last photo/analysis for each plant?

Acceptance criteria:
- Each plant card on the dashboard shows "last checked X days ago" (in Hebrew)
- Plants not checked in more than 3 days are visually highlighted (subtle color or icon)
- The threshold (3 days) is hardcoded for now

#### M1-11: Plant progress visible on planter detail
**As a user, I can see ongoing stats and recent photos on the planter detail page to track each plant's progress.**

Context: Planter detail currently shows plant list. It should surface at-a-glance health and recent activity per plant.

Acceptance criteria:
- Each plant in the planter detail shows: last photo thumbnail, last check date, current status label
- Tapping a plant goes to full plant detail
- The most recent AI observation is shown as a one-line summary

---

## M2: Smart Garden — "It tells me things I didn't notice"

**Goal:** The AI becomes genuinely observant — comparing photos across time, using plant-specific care knowledge, and surfacing patterns and alerts the user would miss.

**Done condition:** I upload a photo of the Thunbergia. The AI compares it to last week's photo, notes the drooping has increased, asks whether the soil is still moist after yesterday's watering, and flags it as possible moisture stress — with medium-low confidence and a suggested next action. I receive an alert the next day reminding me to check it.

### User Stories

#### M2-1: Photo comparison in AI analysis
**As a user, the AI compares today's photo to a previous photo of the same plant and describes what changed.**

Context: The AI analysis prompt currently receives one image. It should receive the most recent prior image for comparison when available.

Acceptance criteria:
- Analysis service retrieves the nearest prior `photo_entry` for the same plant (by `capture_date`)
- Both images are sent to the LLM with a comparison prompt
- Analysis output includes an `observed_changes` field describing visible differences
- If no prior photo exists, comparison is skipped gracefully (not an error)

#### M2-2: Plant-specific AI prompts
**As a user, the AI uses my plant's specific care profile when analyzing — not a generic prompt.**

Context: Care profiles exist in the DB (linked from PRD section 9). The analysis prompt currently does not use them.

Acceptance criteria:
- `analysis_service.py` loads the plant's `CareProfile` before building the prompt
- Prompt includes: species name, known stress signs, follow-up question templates, heat/water sensitivity
- Brachychiton analysis never suggests "water more" without checking drainage first
- Spider plant analysis always asks about direct sun and water type before concluding

#### M2-3: Species-specific follow-up questions
**As a user, the follow-up questions I receive are specific to the plant I'm looking at.**

Context: Follow-up question templates exist in the care profiles (PRD section 9). These should drive the AI's questions rather than generic prompts.

Acceptance criteria:
- `CareProfile.followup_question_templates` is a structured JSON field per species
- Analysis service selects the most relevant template based on the observed issue
- Questions are presented in Hebrew in the UI
- Generic fallback questions exist for plants without templates

#### M2-4: Plant health score
**As a user, I can see a simple health score for each plant that updates after each analysis.**

Context: Derived from `AIAnalysis` fields: `confidence_score`, `suspected_issues`, `final_assessment`. No manual input.

Acceptance criteria:
- Health score is 1–5 (or traffic light: green/yellow/red)
- Calculated from the most recent analysis
- Shown on plant card (dashboard), planter detail, and plant detail page
- In Hebrew: ✓ בריא / ⚠ דורש תשומת לב / ✗ מצב חשוד
- Score is not shown if no analysis exists yet

#### M2-5: Unified plant care timeline
**As a user, I can see a single timeline per plant that shows all events: photos, analysis results, watering, notes, and alerts.**

Context: Currently photos, watering, and analysis are in separate sections. A unified timeline gives the full story of a plant.

Acceptance criteria:
- Plant detail page has a unified timeline section
- Events: photo uploaded, analysis completed, watered, user note added, alert triggered
- Each event shows date, type icon, and a one-line summary
- Sorted chronologically, newest first
- Loads efficiently (pagination or virtual scroll)

#### M2-6: Overdue check alerts
**As a user, I get a visual alert when a plant hasn't been checked in too long.**

Context: Based on last `photo_entry` capture date per plant. Thresholds are plant-specific.

Acceptance criteria:
- Dashboard shows an alert banner or badge for plants overdue for a check
- Default threshold: 3 days for most plants, 7 days for Brachychiton
- Alert is dismissible per session (does not hide permanently)
- Alert text is in Hebrew

#### M2-7: Heat-sensitive plant alerts
**As a user, heat-sensitive plants are flagged during summer conditions.**

Context: PRD section 11 specifies alerts for heat-sensitive plants. This is a seasonal, manual trigger for now (no weather API in scope).

Acceptance criteria:
- A manual "heat wave active" toggle exists in the settings or dashboard
- When active, Chrysanthemum, Thunbergia, Nasturtium, and Spider Plant show a heat warning badge
- Warning text is in Hebrew: "מזג אוויר חם — בדוק תסמיני עקה"
- The toggle state is persisted (not lost on refresh)

#### M2-8: Brachychiton overwatering caution (persistent)
**As a user, the Brachychiton always shows a persistent overwatering caution — this never goes away.**

Context: PRD section 9.8 — this is a hardcoded safety rule.

Acceptance criteria:
- The Brachychiton plant detail page always shows: "הימנע מהשקיה תכופה מיותרת — עצמאות בצורת היא גבוהה"
- This cannot be dismissed or hidden
- The AI analysis prompt for Brachychiton always includes the overwatering caution rule

#### M2-9: Chrysanthemum dog toxicity warning (persistent)
**As a user, Chrysanthemum plants always show a dog toxicity safety warning.**

Context: PRD section 7.8 and 11 — hardcoded safety rule.

Acceptance criteria:
- Both Chrysanthemum plants show a persistent toxicity banner: "⚠ רעיל לכלבים"
- Shown on plant detail page and plant card on dashboard
- Cannot be dismissed

---

## M3: Plant Intelligence — "It actually knows my garden"

**Goal:** The AI has deep, structured knowledge about each plant on this exact balcony, and the user can have a real conversation with it grounded in their plant's actual history.

**Done condition:** I open the Thunbergia detail, type "it drooped again after yesterday's heat — should I water?", and get a response that references its care profile, yesterday's watering event, last week's analysis, and the most recent photo — all in Hebrew if I write in Hebrew.

### User Stories

#### M3-1: Per-species knowledge base
**As a user (and for the AI), each plant species has a rich, structured knowledge base that the AI uses at analysis time.**

Context: Care profiles exist but are minimal. This story enriches them with the full content from PRD section 9 — per species care notes, Israeli climate context, known risks, monitoring rules.

Acceptance criteria:
- `CareProfile` model is enriched: `light_notes`, `watering_notes`, `heat_notes`, `risk_notes`, `stress_signs`, `followup_templates`, `ai_monitoring_rules`, `source_notes`
- All 8 species from the PRD have complete profiles loaded via seed/migration
- AI analysis prompt builder uses all relevant profile fields
- Profile content is in English for the prompt, Hebrew available for display

#### M3-2: Plant onboarding flow
**As a user, when I add context about a new plant (or update an existing one), the AI's knowledge improves for that plant.**

Context: Garden structure is fixed but plants can have individual context: purchase source, initial condition notes, soil mix, pot size, custom observations.

Acceptance criteria:
- Plant detail page has an "onboarding" or "plant info" edit section
- Fields: purchase date (= `planted_at`), purchase source (free text), initial condition note, soil mix, pot size
- This data is passed to AI analysis prompts as plant context
- Editing this info does not affect the fixed plant/planter structure

#### M3-3: Per-plant free chat with the AI
**As a user, I can ask the AI any question about a specific plant and get an answer grounded in that plant's history.**

Context: This is a new feature — no chat exists yet. The chat is scoped to one plant at a time and has full context: care profile, recent analyses, watering history, photos.

Acceptance criteria:
- Plant detail page has a "שאל את הבינה המלאכותית" (Ask AI) chat section
- User can type any question in Hebrew or English
- AI receives: the question, plant species, care profile, last 5 analyses summaries, last 5 watering events, `planted_at`, any onboarding notes
- Response is shown inline in the chat, in the same language as the question
- Chat history is stored per plant (not ephemeral)
- Each chat message references which context was used (for transparency)

#### M3-4: AI references past logs and photos in chat
**As a user, the AI can say "two weeks ago you noted drooping — it's still visible in today's photo" — it references real history.**

Context: Extension of M3-3. The AI chat should surface relevant history automatically.

Acceptance criteria:
- Chat context includes summaries of the last N logs and analysis results for the plant
- AI response may reference a specific past date or observation
- Referenced dates are accurate (pulled from DB, not hallucinated)
- If the AI references a photo, a thumbnail link is shown in the chat message

#### M3-5: AI remembers user-provided context
**As a user, I can tell the AI something about my plant and it will remember it for future analyses.**

Context: e.g. "I switched to rainwater", "I repotted with better drainage mix", "this plant gets afternoon shade now". This is persistent plant context, not just a chat message.

Acceptance criteria:
- Chat has a "save this as plant note" action on AI responses or user messages
- Saved notes are stored in a `PlantNote` model (date, text, source: user/ai)
- Notes are included in AI analysis prompts for that plant
- Notes appear in the unified timeline (M2-5)

#### M3-6: Structured knowledge base is maintainable
**As a developer/product owner, I can update the care knowledge base without touching code.**

Context: Care profile data should live in the database (or a seed file), not hardcoded in prompt strings.

Acceptance criteria:
- Care profiles are loaded from DB at analysis time (not hardcoded in `analysis_service.py`)
- A seed file (`backend/seed/seed.py`) populates all care profiles with the full PRD section 9 content
- Running the seed is idempotent (safe to re-run)
- A simple admin endpoint or script allows updating a care profile without a deployment

---

## What Is Explicitly Out of Scope (For All Milestones Above)

- Modular/dynamic garden structure (fixed by design until explicitly planned)
- Multi-user or household sharing
- Push notifications (browser or mobile)
- Weather API integration (heat wave toggle is manual for now)
- OpenAI provider completion (ollama/gemma4 is the working path)
- Social features, plant marketplace, e-commerce
- Automated disease diagnosis with high certainty

---

## Agent Instructions

When picking up an issue from this roadmap:

1. Read this document in full.
2. Read `.ai/PRD_Balcony_Plants_Dashboard.md` for plant and care logic.
3. Read `docs/frontend-ui-integration-notes.md` for current wiring state.
4. Check `.ai/SUCCESS_CRITERIA.md` before declaring work done.
5. Run `docker compose up -d` and verify the stack is healthy before making changes.
6. Write backend changes with a migration if the model changes.
7. Write tests for any new backend endpoint.
8. All user-facing strings must have Hebrew versions.
9. Do not break existing passing tests.
10. Do not modify the fixed plant/planter seed data structure.
