# Plant Detail Page Revamp

**Date:** 2026-04-06  
**File:** `frontend/app/(shell)/plants/[id]/page.tsx`

## Goal

Reorder the plant detail page so that plant health data and analytics are front and center, instead of the inspection flow prompt. The inspection CTA moves to a sticky bottom bar.

---

## Layout

Two-column grid unchanged (`lg:grid-cols-12`, left=7, right=5). Page header (plant name, status pill, action buttons) unchanged.

### Left column (top → bottom)

1. **Hero photo** — unchanged, full width, aspect 4/3
2. **Photo history gallery** — unchanged, horizontal scroll strip
3. **Health trend timeline** — replaces the plain "היסטוריית מצב" section. Same data (`timeline` / `statusHistory`), but each entry renders a colored status pill (`healthy` / `caution` / `stress`) alongside the note. Uses the existing `HealthStatus` type for color mapping.

### Right column (top → bottom)

1. **AI health card** — moved from the bottom to the top. Contains: observations list, possible issues, recommended action, confidence bar + uncertainty note. Keeps the existing tertiary/AI visual styling.
2. **Care & metrics card** — merges the current "פרופיל טיפול" card and "נתוני מיקרו" card into one. Top section: care grid (last watered, heat sensitivity, watering style, toxicity). Divider. Bottom section: 3-cell metrics row (temperature, humidity, sun hours). Care notes bullet list stays at the bottom of this card.

### Removed from page

- The "מסלול בדיקה לצמח הזה" section card is removed entirely.

---

## Sticky Bottom Bar

A new fixed bar at the bottom of the viewport, scoped to the plant detail page only.

- **Left side:** hint text — "מסלול בדיקה · בדיקה אחרונה לפני X ימים" (derived from the last log date, if available; otherwise "לא בוצעה בדיקה עדיין")
- **Right side:** primary CTA button — "בצע בדיקה" linking to `captureHref` (same href already computed on the page)
- Dark background (`bg-surface-inverse` or equivalent), full width, `z-50`, `pb-safe` for iOS home indicator

---

## Data

No new API calls required. All data already fetched:
- `balconyApi.getPlant(id)` → AI insights, care profile, metrics, observations, issues
- `balconyApi.getPlantStatusHistory(id)` → timeline for health trend

The "last inspection" hint in the sticky bar can use `plant.last_watered` as a proxy for now (or be omitted if null).

---

## Status color mapping

| Status value | Pill style |
|---|---|
| `healthy` | green background |
| `caution` / `warning` | amber background |
| `stress` / `critical` | red background |
| other | neutral/grey |

Reuse the existing `HealthStatus` type and `StatusPill` component styling where possible.

---

## Out of scope

- No new analytics charts or graphs (future iteration)
- No changes to the plants list page
- No changes to the inspection/log flow itself
- No mobile-specific layout changes beyond what the existing responsive grid provides
