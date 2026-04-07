# Frontend UI Integration Notes

_Updated: 2026-04-07_

## What Is Implemented

The frontend contains a Stitch-aligned Hebrew-first RTL UI with these routes:

- `/dashboard`
- `/planters`
- `/planters/[id]`
- `/plants`
- `/plants/[id]`
- `/logs`
- `/logs/new`
- `/compare`
- `/settings`

The current runtime UI source of truth is:

- Stitch project: `projects/10198850520174332487`
- backend responses via `frontend/lib/api.ts`
- a small remaining mock layer for shell/settings display data in `frontend/lib/mock-data.ts`

The implemented visual system follows the approved Mediterranean horticulture direction:

- warm stone / ivory surfaces
- terracotta primary actions
- olive / sage healthy states
- editorial RTL layout with a right-side desktop rail and bottom mobile navigation
- visible UI terminology uses `אדנית` / `אדניות`
- simplified target -> plant -> upload -> verify flow
- camera-first capture flow on mobile
- tonal paper layers instead of hard section borders
- AI verification panels visually separated from operational data

## What Is Still Mocked

Most primary routes are backend-backed now.

The remaining mock-backed or placeholder areas are:

- shell metadata such as the top-level balcony title in `components/shell/app-shell.tsx`
- settings profile and system-status cards in `/settings`
- fallback visual copy in a few empty states

The frontend is no longer fully mock-driven.

## Backend Work Needed For Full Wiring

The backend already provides the main read/write surface used by the frontend:

### Implemented and used by the UI

- `GET /api/balcony`
- `GET /api/planters`
- `GET /api/plants`
- `GET /api/plants/:slug`
- `GET /api/plants/:slug/status-history`
- `GET /api/logs`
- `GET /api/logs/:id`
- `GET /api/watering-events`
- `GET /api/analyses/:id`
- `POST /api/photos`
- `POST /api/logs`
- `PATCH /api/logs/:id`
- `POST /api/watering-events`
- `POST /api/analyses/:id/retry`

### Still incomplete or intentionally placeholder

- frontend auth/session UX
- `GET /api/me` wiring in the frontend
- richer system diagnostics for `/settings`
- backend-side follow-up answer submission flow
- a fully implemented `openai` provider path

## Current Wiring Status

- `/dashboard` reads live balcony and plant data.
- `/planters` and `/planters/[id]` read live planter/plant data.
- `/plants` and `/plants/[id]` read live plant, gallery, status, and analysis state.
- `/logs` reads live log and watering history.
- `/logs/new` creates draft logs, uploads photos immediately, refreshes plant state, and finalizes the report.
- `/compare` reads the current plant gallery and renders a comparison view.
- `/settings` is still a presentation placeholder rather than a live control panel.

## Contract Notes

The frontend assumes these data shapes exist:

- planter contains ordered plant references
- plant detail includes care profile, recent metrics, photo gallery, AI summary, confidence, uncertainty, and status timeline
- compare endpoint returns at least two dated images for the same plant
- log items expose image preview, summary, status, and related plant ids
- watering events are chronologically sortable and human-readable

## Current Validation

Verified locally:

- `npm run build` succeeds in `frontend/`
- backend API routes consumed by the UI respond from the local Docker stack
- the frontend root redirects to `/dashboard`

## Stitch Alignment Decisions

The current frontend was tightened against the Stitch project design system and screen direction with these rules:

- no-line layout treatment: section separation is done with tonal surface shifts instead of visible borders
- primary actions use terracotta gradient buttons with tighter, more architectural corners
- status remains lightweight: dot + text, not heavy filled chips
- input fields follow a studio-ledger pattern with bottom-border emphasis
- the main dashboard avoids a generic analytics grid and starts directly from the operational flow
- the dashboard was later realigned back into an actual overview workspace instead of a step-by-step launcher
- planter detail was reduced to a direct choose-plant action surface
- upload flow now defaults to live camera capture and makes the AI stop conditions explicit: verify a detail, request a clearer photo, then continue
- plant and planter surfaces now preview the likely follow-up question for each selected plant

## Practical Next Step

The next productive tasks are:

1. Replace the remaining shell/settings mock content with backend-backed or explicitly static project metadata.
2. Align the frontend auth story with the existing backend auth API.
3. Harden the async analysis path so a clean local stack includes a running worker and predictable retry/error behavior.
