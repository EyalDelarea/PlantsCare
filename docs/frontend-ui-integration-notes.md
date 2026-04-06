# Frontend UI Integration Notes

_Updated: 2026-04-06_

## What Is Implemented

The frontend now contains a Stitch-aligned Hebrew-first RTL UI with these routes:

- `/dashboard`
- `/planters`
- `/planters/[id]`
- `/plants`
- `/plants/[id]`
- `/logs`
- `/logs/new`
- `/compare`
- `/settings`

The current UI source of truth is:

- Stitch project: `projects/10198850520174332487`
- Frontend mock domain data: `frontend/lib/mock-data.ts`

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

The UI is currently driven entirely by local mock data in `frontend/lib/mock-data.ts`.

These areas are not connected to the backend yet:

- balcony and planter read models
- plant detail data
- photo history and compare data
- watering timeline
- activity logs
- AI observations, confidence, and follow-up questions
- system status in settings
- authenticated user profile

## Backend Work Needed For Full Wiring

The current backend in this repo is still at an early stage. The frontend will need real implementations for the following API surface before the UI is fully live:

### Read data

- `GET /api/balcony`
- `GET /api/planters`
- `GET /api/plants`
- `GET /api/plants/:id`
- `GET /api/plants/:id/status-history`
- `GET /api/logs`
- `GET /api/logs/:id`
- `GET /api/watering-events`
- `GET /api/photos/:id`
- `GET /api/photos/compare`
- `GET /api/analyses/:id`
- `GET /api/me`

### Write flows

- `POST /api/auth/login`
- `POST /api/photos`
- `POST /api/logs`
- `PATCH /api/logs/:id`
- `POST /api/watering-events`
- `POST /api/analyses/:id/followup`

## Frontend Wiring Plan

Recommended order:

1. Replace `mock-data.ts` with typed fetch helpers and response mappers.
2. Wire `/dashboard` first because it exercises the widest read surface.
3. Wire `/plants/[id]` and `/planters/[id]` next because they define the shared detail model shape.
4. Wire `/logs` and `/logs/new` once photo upload and watering endpoints exist.
5. Wire `/compare` after photo history and compare payloads are stable.
6. Wire `/settings` last because it mostly depends on auth and system health endpoints.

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

The next productive task is to build a real `frontend/lib/api.ts` layer and wire `/dashboard` plus `/plants/[id]` to backend responses first, while keeping the current mock-backed design available as the fallback visual reference.
