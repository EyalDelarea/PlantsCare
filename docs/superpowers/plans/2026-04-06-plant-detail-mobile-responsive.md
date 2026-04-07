# Plant Detail Page — Mobile Responsive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the plant detail page fully responsive on mobile, matching the patterns established in the dashboard redesign.

**Architecture:** All changes are in a single server component (`app/(shell)/plants/[id]/page.tsx`). The strategy is: scale typography down at small breakpoints, tighten spacing, reduce card padding on mobile, fix the 3-column metrics grid cramping, and reorder the two sidebar columns so the AI card appears before the long health-trend timeline on mobile.

**Tech Stack:** Next.js 14 (App Router), Tailwind CSS, RTL Hebrew layout

---

## Files

- **Modify:** `frontend/app/(shell)/plants/[id]/page.tsx` — all responsive fixes

---

### Task 1: Fix hero typography and section spacing

**Files:**
- Modify: `frontend/app/(shell)/plants/[id]/page.tsx`

The current hero headline is `text-5xl md:text-7xl` (48 px on a 375 px phone) and the outer wrapper uses `space-y-10` everywhere. The dashboard uses `space-y-6 md:space-y-8` and smaller type that scales up.

- [ ] **Step 1: Update outer wrapper spacing**

In `page.tsx`, line 60, change:
```tsx
<div className="space-y-10 pb-40 lg:pb-28">
```
to:
```tsx
<div className="space-y-6 pb-40 md:space-y-8 lg:space-y-10 lg:pb-28">
```

- [ ] **Step 2: Scale the plant name headline**

Line 72, change:
```tsx
<h1 className="mt-4 font-headline text-5xl font-extrabold tracking-tight md:text-7xl">
```
to:
```tsx
<h1 className="mt-4 font-headline text-3xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
```

- [ ] **Step 3: Commit**

```bash
cd frontend && git add app/\(shell\)/plants/\[id\]/page.tsx
git commit -m "fix: scale plant detail hero typography for mobile"
```

---

### Task 2: Reorder sidebar columns for mobile

**Files:**
- Modify: `frontend/app/(shell)/plants/[id]/page.tsx`

On mobile the current DOM order renders: image → gallery → health trend → AI card → care metrics. The AI card is the most useful quick-read on mobile and should appear before the long timeline.

Fix: make the right column (AI card + care metrics) render first in DOM order on mobile, then use `lg:order-last` to push it back to the right on desktop. The left column gets `lg:order-first`.

- [ ] **Step 1: Add order classes to both grid columns**

Line 92–93, the outer grid `div` and first (left) column:
```tsx
<div className="grid gap-8 lg:grid-cols-12 lg:[direction:ltr]">
  <div className="space-y-8 lg:col-span-7 lg:[direction:rtl]">
```
Change to:
```tsx
<div className="grid gap-8 lg:grid-cols-12 lg:[direction:ltr]">
  <div className="order-last space-y-8 lg:order-first lg:col-span-7 lg:[direction:rtl]">
```

Line 177, the right column:
```tsx
<div className="space-y-8 lg:col-span-5 lg:[direction:rtl]">
```
Change to:
```tsx
<div className="order-first space-y-8 lg:order-last lg:col-span-5 lg:[direction:rtl]">
```

- [ ] **Step 2: Verify the grid still renders correctly at lg**

Open the dev server (`cd frontend && npm run dev`) and confirm:
- Mobile (< 1024 px): AI card and care metrics appear above the image/gallery/timeline
- Desktop (≥ 1024 px): left column (image, gallery, timeline) is on the left; right column (AI card, care metrics) is on the right

- [ ] **Step 3: Commit**

```bash
cd frontend && git add app/\(shell\)/plants/\[id\]/page.tsx
git commit -m "fix: reorder plant detail sidebar for mobile — AI card before timeline"
```

---

### Task 3: Tighten card padding and section headings on mobile

**Files:**
- Modify: `frontend/app/(shell)/plants/[id]/page.tsx`

All content cards use `p-6` flat. On narrow phones this wastes edge space. Section `h2` headings are `text-2xl` flat — scale them down to `text-xl sm:text-2xl` matching dashboard heading style.

- [ ] **Step 1: Reduce card padding on mobile**

There are four sections with `p-6`:
- Gallery section (line 102): `rounded-[2rem] bg-surface-low p-6 shadow-paper`
- Health trend section (line 130): `rounded-[2rem] bg-surface-low p-6 shadow-paper`
- AI card section (line 178): `rounded-[2rem] border border-tertiary/20 bg-tertiary/10 p-6 shadow-paper backdrop-blur`
- Care metrics section (line 235): `rounded-[2rem] bg-surface-low p-6 shadow-paper`

Change all four `p-6` occurrences to `p-4 sm:p-6`. Change all four `rounded-[2rem]` to `rounded-[1.4rem] sm:rounded-[2rem]`:

Gallery section (line 102):
```tsx
<section className="rounded-[1.4rem] bg-surface-low p-4 shadow-paper sm:rounded-[2rem] sm:p-6">
```

Health trend section (line 130):
```tsx
<section className="rounded-[1.4rem] bg-surface-low p-4 shadow-paper sm:rounded-[2rem] sm:p-6">
```

AI card section (line 178):
```tsx
<section className="rounded-[1.4rem] border border-tertiary/20 bg-tertiary/10 p-4 shadow-paper backdrop-blur sm:rounded-[2rem] sm:p-6">
```

Care metrics section (line 235):
```tsx
<section className="rounded-[1.4rem] bg-surface-low p-4 shadow-paper sm:rounded-[2rem] sm:p-6">
```

- [ ] **Step 2: Scale section h2 headings**

Change all `text-2xl` section headings to `text-xl sm:text-2xl`:

Line 104 (gallery heading):
```tsx
<h2 className="font-headline text-xl font-extrabold sm:text-2xl">היסטוריית צילום</h2>
```

Line 136 (health trend heading — inside the `div` next to the icon):
```tsx
<h2 className="font-headline text-xl font-extrabold sm:text-2xl">מגמת בריאות</h2>
```

Line 182 (AI card heading):
```tsx
<h2 className="font-headline text-xl font-extrabold text-caution sm:text-2xl">כרטיס בריאות AI</h2>
```

Line 236 (care metrics heading):
```tsx
<h2 className="font-headline text-xl font-extrabold sm:text-2xl">טיפול ומדדים</h2>
```

- [ ] **Step 3: Commit**

```bash
cd frontend && git add app/\(shell\)/plants/\[id\]/page.tsx
git commit -m "fix: tighten plant detail card padding and heading sizes on mobile"
```

---

### Task 4: Fix cramped 3-column metrics grid on small screens

**Files:**
- Modify: `frontend/app/(shell)/plants/[id]/page.tsx`

The sensor metrics row (`grid-cols-3`, lines 262–281) shows temperature, humidity, and sun hours in three equal columns. On a 375 px screen each cell is ~117 px wide with `p-4`, making text truncate. Switch to 2+1 stacked layout on small screens.

- [ ] **Step 1: Change metrics grid to 2-col on small, 3-col from sm up**

Line 262, change:
```tsx
<div className="grid grid-cols-3 gap-3">
```
to:
```tsx
<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
```

- [ ] **Step 2: Make the third card span full width on mobile**

The third metric card (sun hours, currently line 275) needs `col-span-2 sm:col-span-1` so it takes the full row on mobile:

```tsx
<div className="col-span-2 rounded-[1.4rem] bg-surface-plain p-4 sm:col-span-1">
  <p className="text-sm text-on-surface-muted">שעות אור</p>
  <p className="mt-2 font-semibold text-metric">
    {formatMetric(plant.metrics?.sun_hours)}
  </p>
</div>
```

- [ ] **Step 3: Verify layout looks correct**

Check at 375 px: temperature + humidity side by side, sun hours full-width below.
Check at 640 px+: all three side by side.

- [ ] **Step 4: Commit**

```bash
cd frontend && git add app/\(shell\)/plants/\[id\]/page.tsx
git commit -m "fix: make plant detail metrics grid 2-col on mobile"
```

---

### Task 5: Polish hero action buttons and image rounding on mobile

**Files:**
- Modify: `frontend/app/(shell)/plants/[id]/page.tsx`

The hero image uses `rounded-[2rem]` but on mobile it looks better slightly smaller. The action buttons section wraps fine already but could have tighter top gap.

- [ ] **Step 1: Scale hero image rounding**

Line 94, change:
```tsx
<section className="overflow-hidden rounded-[2rem] shadow-paper">
```
to:
```tsx
<section className="overflow-hidden rounded-[1.4rem] shadow-paper sm:rounded-[2rem]">
```

- [ ] **Step 2: Reduce gap between title and buttons on mobile**

Line 80, change:
```tsx
<div className="flex flex-wrap gap-3">
```
to:
```tsx
<div className="flex flex-wrap gap-2 sm:gap-3">
```

- [ ] **Step 3: Make buttons full-width on small screens**

Line 81–88, update both buttons to go full-width on mobile:
```tsx
<Button className="w-full sm:w-auto" href={`/compare?plant=${plant.slug}`}>
  <Icon name="compare" />
  השוואה
</Button>
<Button className="w-full sm:w-auto" href={captureHref} variant="secondary">
  <Icon name="photo_camera" />
  צלם עכשיו
</Button>
```

- [ ] **Step 4: Commit**

```bash
cd frontend && git add app/\(shell\)/plants/\[id\]/page.tsx
git commit -m "fix: plant detail hero image rounding and full-width buttons on mobile"
```
