# Remove Shell Mock Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `balconyMeta` mock data in the app shell with real data from `GET /api/balcony`, streaming the title in via Suspense so the shell renders immediately with a shimmer skeleton.

**Architecture:** `layout.tsx` creates a small async server component (`BalconyName`) that fetches `balconyApi.getBalcony()` and returns `balcony.name`. It wraps this in `<Suspense fallback={<BalconyNameSkeleton />}>` and passes the resulting `ReactNode` as `balconyNameSlot` to `AppShell`. `AppShell` renders the slot where `balconyMeta.title` previously appeared. `mock-data.ts` has `balconyMeta` and `cornerTreeTarget` removed.

**Tech Stack:** Next.js 16 (App Router, RSC streaming), React Suspense, TypeScript

---

### Task 1: Wire `AppShell` to accept a `balconyNameSlot` prop

**Files:**
- Modify: `frontend/components/shell/app-shell.tsx`

- [ ] **Step 1: Update the component signature and remove the mock import**

Replace the top of `frontend/components/shell/app-shell.tsx`:

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn, routeSection } from "@/lib/utils";
```

(Remove the `import { balconyMeta } from "@/lib/mock-data";` line.)

- [ ] **Step 2: Update the component props and body**

Replace the `AppShell` function signature and the two `balconyMeta.title` usages:

```tsx
export function AppShell({
  children,
  balconyNameSlot,
}: {
  children: React.ReactNode;
  balconyNameSlot: React.ReactNode;
}) {
  const pathname = usePathname();
  const activeSection = routeSection(pathname);
  const mobileTitle = sectionTitles[activeSection];
```

In the desktop header, replace `{balconyMeta.title}` with `{balconyNameSlot}`:

```tsx
<Link
  className="relative z-10 min-w-0 font-headline text-xl font-extrabold tracking-tight text-primary"
  href="/dashboard"
>
  {balconyNameSlot}
</Link>
```

In the mobile header, replace `{mobileTitle}` with the slot fallback:

```tsx
<p className="truncate text-sm font-semibold text-on-surface">
  {mobileTitle ?? balconyNameSlot}
</p>
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd /Users/youruser/Desktop/code/balcony/frontend && npx tsc --noEmit 2>&1 | head -30
```

Expected: errors only about `layout.tsx` not passing `balconyNameSlot` yet (or zero errors if layout already passes it).

- [ ] **Step 4: Commit**

```bash
git add frontend/components/shell/app-shell.tsx
git commit -m "feat: accept balconyNameSlot prop in AppShell, remove balconyMeta import"
```

---

### Task 2: Update `layout.tsx` to stream the balcony name

**Files:**
- Modify: `frontend/app/(shell)/layout.tsx`

- [ ] **Step 1: Rewrite layout.tsx**

Replace the entire file content:

```tsx
import { Suspense } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { balconyApi } from "@/lib/api";

export const dynamic = "force-dynamic";

async function BalconyName() {
  const balcony = await balconyApi.getBalcony();
  return <>{balcony.name}</>;
}

function BalconyNameSkeleton() {
  return (
    <span
      aria-hidden
      className="inline-block h-[1em] w-28 animate-pulse rounded bg-primary/20 align-middle"
    />
  );
}

export default function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell
      balconyNameSlot={
        <Suspense fallback={<BalconyNameSkeleton />}>
          <BalconyName />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles cleanly**

```bash
cd /Users/youruser/Desktop/code/balcony/frontend && npx tsc --noEmit 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/app/(shell)/layout.tsx
git commit -m "feat: stream balcony name into AppShell via Suspense slot"
```

---

### Task 3: Remove `balconyMeta` and `cornerTreeTarget` from `mock-data.ts`

**Files:**
- Modify: `frontend/lib/mock-data.ts`

- [ ] **Step 1: Delete the two exports**

Remove these lines from `frontend/lib/mock-data.ts` (around lines 102–116):

```ts
export const balconyMeta = {
  title: "גינת המרפסת",
  subtitle: "תל אביב · חזית דרום · 4 אדניות + עץ פינתי",
  dimensions: "4.2m x 1.8m",
  cornerTree: "ברכיקיטון צפצפתי",
};

export const cornerTreeTarget = {
  id: "corner-tree",
  title: "עץ פינתי",
  subtitle: "ברכיקיטון צפצפתי",
  location: "פינת המרפסת",
};
```

- [ ] **Step 2: Verify no remaining references**

```bash
grep -r "balconyMeta\|cornerTreeTarget" /Users/youruser/Desktop/code/balcony/frontend --include="*.ts" --include="*.tsx"
```

Expected: no output.

- [ ] **Step 3: Verify TypeScript compiles cleanly**

```bash
cd /Users/youruser/Desktop/code/balcony/frontend && npx tsc --noEmit 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/lib/mock-data.ts
git commit -m "chore: remove balconyMeta and cornerTreeTarget from mock-data"
```

---

### Task 4: Verify build and open PR

- [ ] **Step 1: Run full frontend build**

```bash
cd /Users/youruser/Desktop/code/balcony/frontend && npm run build 2>&1 | tail -20
```

Expected: build completes without errors.

- [ ] **Step 2: Run lint**

```bash
cd /Users/youruser/Desktop/code/balcony/frontend && npm run lint 2>&1 | tail -20
```

Expected: no errors or warnings introduced by this change.

- [ ] **Step 3: Open PR**

```bash
gh pr create \
  --title "fix: replace balconyMeta mock with real backend data in app shell" \
  --body "$(cat <<'EOF'
Closes #2

## Summary
- `AppShell` now accepts a `balconyNameSlot: ReactNode` prop instead of importing `balconyMeta`
- `(shell)/layout.tsx` streams `BalconyRead.name` into the slot via an async RSC wrapped in `<Suspense>`; a shimmer skeleton shows while the fetch is in-flight
- `balconyMeta` and `cornerTreeTarget` removed from `mock-data.ts`

## Test plan
- [ ] Start the local stack (`make dev`) and open http://localhost:3000
- [ ] Desktop header shows real balcony name from the backend (not "גינת המרפסת" hardcoded)
- [ ] Mobile header shows section titles normally; falls back to balcony name on unmatched routes
- [ ] A shimmer placeholder is visible in the header while the backend responds (throttle network to verify)
- [ ] `npm run build` passes cleanly
- [ ] `npm run lint` passes cleanly

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```
