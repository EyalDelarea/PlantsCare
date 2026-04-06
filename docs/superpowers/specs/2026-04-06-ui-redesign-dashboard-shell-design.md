# UI Redesign — Shell & Dashboard

**Date:** 2026-04-06
**Scope:** Shell (navigation) + Dashboard page only. Other pages inherit the new nav but keep existing layouts.
**Branch strategy:** Implement in an isolated git worktree (`feat/ui-redesign-shell-dashboard`) — multiple agents may be active on `main`.

---

## Context

גינת המרפסת is a personal balcony plant-monitoring app used primarily on mobile. The current UI uses a right-side desktop sidebar, a complex planter-map grid, and glassmorphism card styles that feel dense on mobile. The goal is a cleaner, more practical feel — closer to a utility app (Linear/Notion aesthetic) than a decorative garden site.

**Primary usage pattern:** Open on phone → scan which plants need attention → tap to photograph if needed.

---

## Design Tokens (unchanged)

Keep all existing CSS variables in `globals.css`. No color changes.

```
--primary: #973100       (terracotta, accent)
--background: #fbf9f4    (warm cream)
--surface-low: #f5f3ee
--on-surface-muted: #594139
```

The `paper-soft` and `assistant-wash` utility classes are retained. Cards switch from `paper-soft` gradient to plain `background: white` with a lighter `box-shadow: 0 2px 8px rgba(89,65,57,0.07)`.

---

## 1. Shell — Navigation (`app-shell.tsx`)

### Desktop (≥ lg breakpoint)

Replace the right-side 270px sidebar with a **horizontal top nav bar**:

- Height: `52px`, `background: white`, `border-bottom: 1px solid var(--surface-low)`
- Layout (RTL): logo/wordmark on the right → nav links centered → "צילום חדש" CTA button on the left
- Nav links: `font-size: 0.875rem`, `font-weight: 500`, terracotta color + `background: var(--background)` on active state, `border-radius: 8px`
- CTA button: existing `<Button href="/logs/new">` styled with terracotta background, moved into nav

### Mobile (< lg breakpoint)

Simplify the existing bottom dock:

- Remove backdrop blur and glass layering from `.soft-dock` — replace with `background: white`, `box-shadow: 0 -1px 0 var(--surface-low), 0 -8px 24px rgba(89,65,57,0.06)`
- Active item: remove full background highlight → show a 4px terracotta dot below the icon instead
- Add a minimal top bar on mobile: page title (left) + `+` icon button (right, links to `/logs/new`)
  - Height: ~44px, white background, `border-bottom: 1px solid var(--surface-low)`
  - The `+` button is `28×28px`, terracotta background, `border-radius: 8px`

### Removed

- Desktop sidebar (`hidden w-72 flex-col ... lg:flex`) — replaced entirely by top nav
- The live clock display in the sidebar header
- `balconyMeta.subtitle` line (shown in sidebar) — not needed in top nav

---

## 2. Dashboard Page (`app/(shell)/dashboard/page.tsx`)

The dashboard is restructured into a **vertical card feed** on mobile, with a two-column layout on desktop.

### Section A — Hero header

**Before:** Large `h1` with full subtitle paragraph, separate CTA buttons row.

**After:** Compact two-line header:
- Location pill: `{balcony.location} · {balcony.orientation}` — small, muted, monospace
- Balcony name: `h1`, `text-2xl font-extrabold` (reduced from `text-6xl` on desktop — let content breathe)
- No subtitle paragraph (remove the long description text)
- CTA buttons move into the top nav bar on desktop; on mobile they live in the sticky top bar `+` button

### Section B — Stat chips row

Replace the current `grid-cols-2 / grid-cols-3` stat cards with a **horizontal chips row**:

- 3 chips, flex layout, equal width
- White background, `border-radius: 12px`, `box-shadow: 0 2px 8px rgba(89,65,57,0.07)`
- Each chip: large bold number in terracotta (`text-3xl font-extrabold`) + small muted label below
- Values: "צריכים בדיקה" count / active planters count / last watered relative date

### Section C — "דורש טיפול היום" plant feed

**Before:** List of `Link` cards inside a section next to `BalconyMap`.

**After:** Full-width vertical feed of plant cards (no side-by-side with map on mobile):

Each plant card:
- White background, `border-radius: 14px`, `padding: 10px 12px`
- Left: plant name (semibold) + location (muted small) + `ai_summary` if present (muted small, 2-line max)
- Right: `<StatusPill>` badge + a `📷 צלם` action button (only shown if `plant.status !== 'חיוני'`)
  - Action button: terracotta text, `background: #fff5f1`, `border: 1px solid #f3c9bc`, `border-radius: 8px`, links to `/logs/new?plant={slug}`

On desktop (≥ lg), the feed occupies the left ~60% column; the right ~40% holds the map + AI summary.

### Section D — BalconyMap

- Remains on desktop (right column), visually unchanged
- **Hidden on mobile** — map is moved below the feed as a collapsible "פריסת אדניות" section, collapsed by default

### Section E — AI summary card

- Moved below the plant feed (both mobile and desktop right panel)
- Uses existing `assistant-wash` class, no visual change
- Compact: no icon label row change needed

### Section F — "פעילות אחרונה" + "מצב האדניות" sections

- **Removed from dashboard** — this information is available on `/planters` and `/plants`
- Reduces scroll length significantly on mobile

---

## 3. Style System Notes (for future pages)

The following conventions are established for any future page redesigns:

| Token | Usage |
|---|---|
| White card | `background: white; border-radius: 14px; box-shadow: 0 2px 8px rgba(89,65,57,0.07)` |
| Section label | `text-xs font-bold uppercase tracking-widest text-on-surface-muted` |
| Stat chip | See Section B above |
| Action button (inline) | `text-xs font-bold text-primary bg-[#fff5f1] border border-[#f3c9bc] rounded-lg px-2 py-1` |
| Page header | Compact 2-line: location pill + name only, no subtitle paragraph |

---

## 4. Files Changed

| File | Change |
|---|---|
| `components/shell/app-shell.tsx` | Replace sidebar with top nav; simplify mobile dock |
| `app/(shell)/dashboard/page.tsx` | Restructure all sections per spec above |
| `app/globals.css` | Minor: add `.white-card` utility if needed; no token changes |

---

## 5. Implementation Notes

- Work in git worktree on branch `feat/ui-redesign-shell-dashboard`
- Do not touch any other page components — they will inherit the new nav automatically
- The `BalconyMap` component is used as-is; no internal changes
- The `StatusPill` component is used as-is
- The "no operational data" empty state in the dashboard should get the same stat chips + compact header treatment
