# Remove Shell Mock Data (Issue #2)

**Date:** 2026-04-08  
**Milestone:** M0 – Close the Gaps  
**Issue:** EyalDelarea/PlantsCare#2

## Problem

`frontend/lib/mock-data.ts` exports `balconyMeta` (a hardcoded Hebrew title and subtitle). `components/shell/app-shell.tsx` imports and renders `balconyMeta.title` in both the desktop header and the mobile header fallback. The real data is available from `GET /api/balcony` (`BalconyRead.name`), which the dashboard page already uses.

`cornerTreeTarget` is also exported from `mock-data.ts` but is unused anywhere.

## Goal

- App shell title comes from the backend `BalconyRead.name`
- `mock-data.ts` no longer exports `balconyMeta` or `cornerTreeTarget`
- No placeholder or hardcoded Hebrew strings in the core layout
- Shell renders immediately with a shimmer skeleton while the backend responds

## Architecture

### Streaming pattern

`AppShell` is a `"use client"` component (requires `usePathname`) — it cannot be async or fetch data directly on the server. Making `(shell)/layout.tsx` async and awaiting the fetch would block the entire shell from streaming until the backend responds.

The chosen approach passes the title as a `ReactNode` slot:

1. `layout.tsx` (server, synchronous) creates a small async server component `BalconyName` that fetches `balconyApi.getBalcony()` and returns `balcony.name`.
2. `BalconyName` is wrapped in `<Suspense fallback={<BalconyNameSkeleton />}>`.
3. The resulting `ReactNode` is passed to `AppShell` as a `balconyNameSlot` prop.
4. `AppShell` renders `{balconyNameSlot}` where `balconyMeta.title` previously appeared.

This means the shell structure renders instantly. Only the title placeholder streams in — no full-page block, no client waterfall.

### Skeleton

`BalconyNameSkeleton` is a `<span>` with `animate-pulse` and a width that approximates the expected title length. It sits inline in the header link and the mobile `<p>` tag without shifting layout.

## Affected Files

| File | Change |
|------|--------|
| `frontend/app/(shell)/layout.tsx` | Add `BalconyName` async component + `BalconyNameSkeleton`; pass `balconyNameSlot` to `AppShell` |
| `frontend/components/shell/app-shell.tsx` | Accept `balconyNameSlot: React.ReactNode`; remove `balconyMeta` import; render slot in desktop header and mobile title fallback |
| `frontend/lib/mock-data.ts` | Remove `balconyMeta` and `cornerTreeTarget` exports |

## Acceptance Criteria

- Desktop header link renders `balcony.name` from the backend
- Mobile header falls back to `balcony.name` (via slot) when the current route has no section title
- A shimmer skeleton appears in the title position while the fetch is in-flight
- `mock-data.ts` no longer exports `balconyMeta` or `cornerTreeTarget`
- No hardcoded Hebrew strings remain in `app-shell.tsx`
- TypeScript builds cleanly (`npm run build`)
