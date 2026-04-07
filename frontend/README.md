# Frontend

Next.js 14 App Router frontend for the Balcony dashboard.

## Scope

- Hebrew-first RTL UI
- dashboard, planters, plants, logs, compare, and settings routes
- backend proxy at `app/api/backend/[...path]/route.ts`
- mobile-oriented photo review flow

## Main Routes

- `/dashboard`
- `/planters`
- `/planters/[id]`
- `/plants`
- `/plants/[id]`
- `/logs`
- `/logs/new`
- `/compare`
- `/settings`

## Data Sources

Most primary screens now read from the backend through `frontend/lib/api.ts`.

Remaining mock-backed surfaces are intentionally limited:

- shell metadata in `components/shell/app-shell.tsx`
- settings profile/system placeholder content

## Key Files

- `app/layout.tsx`: root RTL layout and global fonts
- `app/(shell)/`: main app routes
- `components/logs/new-log-flow.tsx`: immediate upload-and-review flow
- `components/plants/analysis-poller.tsx`: client polling for async analysis state
- `lib/api.ts`: typed backend fetch layer
- `lib/types.ts`: frontend contracts for backend payloads

## Local Development

From `frontend/`:

```bash
npm install
npm run dev
```

The app expects the backend proxy target to be available through:

- `BACKEND_URL` for server-side requests
- `NEXT_PUBLIC_API_URL` for direct local development fallback

In the full repo flow, these are provided by Docker Compose.

## Commands

```bash
npm run dev
npm run lint
npm run test:unit
npm run build
npm run start
npm run test:e2e
```

`npm run test:e2e` expects the app stack to already be running and uses `PLAYWRIGHT_BASE_URL` when set.

## Current Notes

- The app is backend-backed for the main dashboard, planter, plant, logs, compare, and upload flows.
- The frontend root redirects to `/dashboard`.
- There is currently no dedicated login page or enforced frontend session flow.
- `/settings` is still mostly presentation placeholder content.

Project-wide setup, local stack instructions, and publishing notes live in the root [README.md](../README.md).
