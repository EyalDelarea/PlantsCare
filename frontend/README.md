# Frontend

Next.js 14 App Router frontend for the Balcony dashboard.

## Scope

- Hebrew-first RTL UI
- dashboard, planters, plants, logs, compare, and settings routes
- backend proxy at `app/api/backend/[...path]/route.ts`
- mobile-oriented photo review flow

## Data Sources

Most primary screens now read from the backend through `frontend/lib/api.ts`.

Remaining mock-backed surfaces are intentionally limited:

- shell metadata in `components/shell/app-shell.tsx`
- settings profile/system placeholder content

## Commands

```bash
npm run dev
npm run build
```

Project-wide setup, local stack instructions, and publishing notes live in the root [README.md](../README.md).
