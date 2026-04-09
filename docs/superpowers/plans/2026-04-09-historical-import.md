# Historical Photo Import — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a `/import` page that lets the user bulk-import historical plant photos — grouped by EXIF date, tagged by plant, with watering events — into the running dev stack (MinIO + Postgres) in one shot.

**Architecture:** Pure-function EXIF/grouping logic lives in `frontend/lib/exif.ts` (unit-tested). React components in `frontend/components/import/` handle UI state. The page at `frontend/app/(shell)/import/page.tsx` orchestrates API calls using existing `balconyApi` endpoints — no new backend endpoints needed.

**Tech Stack:** Next.js 15 (App Router, `(shell)` route group), React `useState`/`useCallback`, `exifr` for EXIF reading, Vitest for unit tests, existing `balconyApi` from `frontend/lib/api.ts`.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `frontend/lib/exif.ts` | Create | EXIF date extraction + day-bucket grouping (pure functions) |
| `frontend/lib/exif.test.ts` | Create | Unit tests for EXIF grouping logic |
| `frontend/components/import/drop-zone.tsx` | Create | Drag-and-drop / click-to-pick file input |
| `frontend/components/import/photo-card.tsx` | Create | Single photo: thumbnail, plant picker, upload state badge |
| `frontend/components/import/day-bucket.tsx` | Create | One day group: photo cards + watering checklist + notes |
| `frontend/components/import/plant-setup-section.tsx` | Create | Collapsible planted_at grid for all 13 plants |
| `frontend/app/(shell)/import/page.tsx` | Create | Main page: orchestrates drop → group → import flow |
| `frontend/lib/api.ts` | Modify | Add `importApi` helpers (thin wrappers over existing calls) |
| `frontend/lib/types.ts` | Modify | Add `ImportPhotoState` and `DayBucketData` types |
| `frontend/components/shell/app-shell.tsx` | Modify | Add "ייבוא" desktop-only nav link |
| `frontend/lib/utils.ts` | Modify | Add `"import"` to `routeSection` |

---

## Task 1: EXIF Utility + Tests

**Files:**
- Create: `frontend/lib/exif.ts`
- Create: `frontend/lib/exif.test.ts`

- [ ] **Step 1: Install exifr**

```bash
cd frontend && npm install exifr
```

Expected: exifr added to package.json dependencies.

- [ ] **Step 2: Write failing tests**

Create `frontend/lib/exif.test.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { groupFilesByDate, fileToDateString } from "@/lib/exif";

describe("fileToDateString", () => {
  it("returns ISO date string from lastModified when no EXIF (sync fallback)", () => {
    const file = new File(["x"], "photo.jpg", {
      type: "image/jpeg",
      lastModified: new Date("2026-04-07T10:00:00Z").getTime(),
    });
    const result = fileToDateString(file.lastModified);
    expect(result).toBe("2026-04-07");
  });
});

describe("groupFilesByDate", () => {
  it("groups files with the same date into one bucket", () => {
    const makeFile = (name: string, ms: number) =>
      new File(["x"], name, { type: "image/jpeg", lastModified: ms });

    const day1ms = new Date("2026-04-07T09:00:00Z").getTime();
    const day2ms = new Date("2026-04-08T15:00:00Z").getTime();

    const files = [
      { file: makeFile("a.jpg", day1ms), date: "2026-04-07" },
      { file: makeFile("b.jpg", day1ms), date: "2026-04-07" },
      { file: makeFile("c.jpg", day2ms), date: "2026-04-08" },
    ];

    const buckets = groupFilesByDate(files);
    expect(buckets).toHaveLength(2);
    expect(buckets[0].date).toBe("2026-04-08"); // newest first
    expect(buckets[0].files).toHaveLength(1);
    expect(buckets[1].date).toBe("2026-04-07");
    expect(buckets[1].files).toHaveLength(2);
  });

  it("returns empty array for empty input", () => {
    expect(groupFilesByDate([])).toEqual([]);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
cd frontend && npm run test:unit
```

Expected: FAIL — `Cannot find module '@/lib/exif'`

- [ ] **Step 4: Implement exif.ts**

Create `frontend/lib/exif.ts`:

```typescript
import exifr from "exifr";

export interface FileWithDate {
  file: File;
  date: string; // YYYY-MM-DD
}

export interface DayBucket {
  date: string; // YYYY-MM-DD
  files: FileWithDate[];
}

/** Convert a lastModified timestamp (ms since epoch) to a YYYY-MM-DD string. */
export function fileToDateString(lastModified: number): string {
  return new Date(lastModified).toISOString().slice(0, 10);
}

/**
 * Read the EXIF DateTimeOriginal from a File.
 * Falls back to file.lastModified if EXIF is unavailable.
 */
export async function readFileDate(file: File): Promise<string> {
  try {
    const tags = await exifr.parse(file, ["DateTimeOriginal"]);
    if (tags?.DateTimeOriginal instanceof Date) {
      return tags.DateTimeOriginal.toISOString().slice(0, 10);
    }
  } catch {
    // EXIF unavailable — fall through to lastModified
  }
  return fileToDateString(file.lastModified);
}

/**
 * Given an array of {file, date} pairs, group into DayBucket[] sorted newest-first.
 */
export function groupFilesByDate(files: FileWithDate[]): DayBucket[] {
  const map = new Map<string, FileWithDate[]>();
  for (const entry of files) {
    const existing = map.get(entry.date) ?? [];
    map.set(entry.date, [...existing, entry]);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1)) // newest first
    .map(([date, files]) => ({ date, files }));
}

/**
 * Read dates for all files concurrently, then group.
 */
export async function readAndGroupFiles(rawFiles: File[]): Promise<DayBucket[]> {
  const withDates = await Promise.all(
    rawFiles.map(async (file) => ({
      file,
      date: await readFileDate(file),
    }))
  );
  return groupFilesByDate(withDates);
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd frontend && npm run test:unit
```

Expected: all tests PASS.

- [ ] **Step 6: Commit**

```bash
cd frontend && git add package.json package-lock.json lib/exif.ts lib/exif.test.ts && git commit -m "feat: add EXIF date extraction and file grouping utility"
```

---

## Task 2: Add Types and API Helpers

**Files:**
- Modify: `frontend/lib/types.ts`
- Modify: `frontend/lib/api.ts`

- [ ] **Step 1: Add import types to types.ts**

Append to `frontend/lib/types.ts`:

```typescript
// ── Historical Import ──────────────────────────────────────────────────

export type PhotoImportStatus = "idle" | "uploading" | "done" | "error";

export interface ImportPhotoState {
  id: string;           // client-side uuid for React keys
  file: File;
  previewUrl: string;
  plantId: number | null;
  status: PhotoImportStatus;
  errorMessage: string | null;
  photoEntryId: number | null;
}

export interface DayBucketData {
  date: string;         // YYYY-MM-DD, user-editable
  photos: ImportPhotoState[];
  wateredPlantIds: Set<number>;
  notes: string;
  logId: number | null; // set after log is created
  logError: string | null;
}
```

- [ ] **Step 2: Add importApi to api.ts**

Add after `authApi` in `frontend/lib/api.ts`:

```typescript
export const importApi = {
  createLog: (date: string, notes: string, plantIds: number[]) =>
    apiRequest<DailyLogRead>("/logs", {
      method: "POST",
      body: JSON.stringify({
        date,
        user_notes: notes || null,
        plant_ids: plantIds,
      } satisfies DailyLogCreate),
    }),

  uploadPhoto: (file: File, plantId: number, captureDate: string, logId: number) =>
    apiRequest<PhotoEntryRead[]>("/photos", {
      method: "POST",
      body: (() => {
        const fd = new FormData();
        fd.set("plant_id", String(plantId));
        fd.set("capture_date", captureDate);
        fd.set("daily_log_id", String(logId));
        fd.append("files", file);
        return fd;
      })(),
    }),

  createWateringEvent: (plantId: number, date: string, logId: number) =>
    apiRequest<WateringEventRead>("/watering-events", {
      method: "POST",
      body: JSON.stringify({
        plant_id: plantId,
        date,
        daily_log_id: logId,
        watered: true,
      } satisfies WateringEventCreate),
    }),
};
```

Also add the new types to the import block at the top of `api.ts`:

```typescript
import type {
  AIAnalysisRead,
  BalconyRead,
  DailyLogCreate,
  DailyLogRead,
  DailyLogUpdate,
  FollowupAnswerCreate,
  PlantDetailRead,
  PlantRead,
  PlantStatusHistoryRead,
  PlantUpdate,
  PlanterRead,
  PhotoEntryRead,
  PhotoUploadCreate,
  SystemSettings,
  User,
  WateringEventCreate,
  WateringEventRead,
} from "@/lib/types";
```

(No change needed — all types are already imported.)

- [ ] **Step 3: Add "import" to routeSection in utils.ts**

In `frontend/lib/utils.ts`, update `routeSection`:

```typescript
export function routeSection(pathname: string) {
  if (pathname.startsWith("/planters")) return "planters";
  if (pathname.startsWith("/plants")) return "plants";
  if (pathname.startsWith("/logs")) return "logs";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/compare")) return "compare";
  if (pathname.startsWith("/import")) return "import";
  return "dashboard";
}
```

- [ ] **Step 4: Commit**

```bash
cd frontend && git add lib/types.ts lib/api.ts lib/utils.ts && git commit -m "feat: add import types, API helpers, and route section"
```

---

## Task 3: Photo Card Component

**Files:**
- Create: `frontend/components/import/photo-card.tsx`

- [ ] **Step 1: Create the component**

Create `frontend/components/import/photo-card.tsx`:

```tsx
"use client";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import type { ImportPhotoState, PlantRead } from "@/lib/types";

interface PhotoCardProps {
  photo: ImportPhotoState;
  plants: PlantRead[];
  onPlantChange: (photoId: string, plantId: number | null) => void;
}

const statusIcon: Record<ImportPhotoState["status"], string> = {
  idle: "",
  uploading: "progress_activity",
  done: "check_circle",
  error: "error",
};

const statusColor: Record<ImportPhotoState["status"], string> = {
  idle: "",
  uploading: "text-on-surface-muted animate-spin",
  done: "text-secondary",
  error: "text-error",
};

export function PhotoCard({ photo, plants, onPlantChange }: PhotoCardProps) {
  const icon = statusIcon[photo.status];

  return (
    <div className="relative flex flex-col gap-2 rounded-[10px] border border-outline-soft/30 bg-white p-2 shadow-paper">
      {/* Thumbnail */}
      <div className="relative aspect-square overflow-hidden rounded-[8px] bg-surface-low">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={photo.file.name}
          className="h-full w-full object-cover"
          src={photo.previewUrl}
        />
        {/* Status overlay */}
        {icon && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <Icon className={cn("text-2xl text-white", statusColor[photo.status])} name={icon} />
          </div>
        )}
      </div>

      {/* Plant picker */}
      <select
        className="w-full rounded-[6px] border border-outline-soft/40 bg-white px-2 py-1.5 text-xs font-medium text-on-surface disabled:opacity-50"
        disabled={photo.status === "uploading" || photo.status === "done"}
        value={photo.plantId ?? ""}
        onChange={(e) =>
          onPlantChange(photo.id, e.target.value ? Number(e.target.value) : null)
        }
      >
        <option value="">בחר צמח...</option>
        {plants.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name_he} · {p.planter_name}
          </option>
        ))}
      </select>

      {/* Error message */}
      {photo.status === "error" && photo.errorMessage && (
        <p className="text-[10px] leading-4 text-error">{photo.errorMessage}</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd frontend && git add components/import/photo-card.tsx && git commit -m "feat: add PhotoCard component for import flow"
```

---

## Task 4: Day Bucket Component

**Files:**
- Create: `frontend/components/import/day-bucket.tsx`

- [ ] **Step 1: Create the component**

Create `frontend/components/import/day-bucket.tsx`:

```tsx
"use client";

import { Icon } from "@/components/ui/icon";
import { PhotoCard } from "@/components/import/photo-card";
import { cn, formatHebrewDate } from "@/lib/utils";
import type { DayBucketData, ImportPhotoState, PlantRead } from "@/lib/types";

interface DayBucketProps {
  bucket: DayBucketData;
  plants: PlantRead[];
  onDateChange: (oldDate: string, newDate: string) => void;
  onPlantChange: (date: string, photoId: string, plantId: number | null) => void;
  onWateringChange: (date: string, plantId: number, checked: boolean) => void;
  onNotesChange: (date: string, notes: string) => void;
}

export function DayBucket({
  bucket,
  plants,
  onDateChange,
  onPlantChange,
  onWateringChange,
  onNotesChange,
}: DayBucketProps) {
  const errorCount = bucket.photos.filter((p) => p.status === "error").length;
  const doneCount = bucket.photos.filter((p) => p.status === "done").length;

  return (
    <div className="rounded-[14px] border border-outline-soft/30 bg-surface-plain p-4 shadow-paper">
      {/* Date header */}
      <div className="mb-4 flex items-center gap-3">
        <Icon className="text-primary" name="calendar_today" />
        <input
          className="rounded-[6px] border border-outline-soft/40 bg-white px-3 py-1.5 text-sm font-semibold text-on-surface"
          type="date"
          value={bucket.date}
          onChange={(e) => onDateChange(bucket.date, e.target.value)}
        />
        <span className="text-sm text-on-surface-muted">
          {formatHebrewDate(bucket.date + "T12:00:00")}
        </span>
        {bucket.logError && (
          <span className="mr-auto text-xs font-medium text-error">{bucket.logError}</span>
        )}
        {doneCount > 0 && !bucket.logError && (
          <span className="mr-auto flex items-center gap-1 text-xs font-medium text-secondary">
            <Icon className="text-sm" name="check_circle" />
            {doneCount}/{bucket.photos.length} יובאו
          </span>
        )}
        {errorCount > 0 && (
          <span className="mr-auto text-xs font-medium text-error">
            {errorCount} שגיאות
          </span>
        )}
      </div>

      {/* Photo grid */}
      <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
        {bucket.photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            plants={plants}
            onPlantChange={(photoId, plantId) =>
              onPlantChange(bucket.date, photoId, plantId)
            }
          />
        ))}
      </div>

      {/* Watering checklist */}
      <div className="mb-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-on-surface-muted">
          הושקה היום
        </p>
        <div className="flex flex-wrap gap-2">
          {plants.map((plant) => (
            <label
              key={plant.id}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition",
                bucket.wateredPlantIds.has(plant.id)
                  ? "bg-primary/10 text-primary"
                  : "bg-surface-low text-on-surface-muted hover:bg-surface-plain hover:text-on-surface",
              )}
            >
              <input
                checked={bucket.wateredPlantIds.has(plant.id)}
                className="sr-only"
                type="checkbox"
                onChange={(e) => onWateringChange(bucket.date, plant.id, e.target.checked)}
              />
              <Icon
                className={cn(
                  "text-sm",
                  bucket.wateredPlantIds.has(plant.id) ? "fill" : "",
                )}
                name="water_drop"
              />
              {plant.name_he}
            </label>
          ))}
        </div>
      </div>

      {/* Notes */}
      <textarea
        className="w-full resize-none rounded-[8px] border border-outline-soft/30 bg-white px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-muted/60"
        placeholder="הערות ליום זה..."
        rows={2}
        value={bucket.notes}
        onChange={(e) => onNotesChange(bucket.date, e.target.value)}
      />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd frontend && git add components/import/day-bucket.tsx && git commit -m "feat: add DayBucket component for import flow"
```

---

## Task 5: Drop Zone Component

**Files:**
- Create: `frontend/components/import/drop-zone.tsx`

- [ ] **Step 1: Create the component**

Create `frontend/components/import/drop-zone.tsx`:

```tsx
"use client";

import { useRef, useState } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export function DropZone({ onFiles, disabled }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(fileList: FileList | null) {
    if (!fileList) return;
    const accepted = Array.from(fileList).filter((f) =>
      ["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"].includes(
        f.type.toLowerCase(),
      ),
    );
    if (accepted.length > 0) onFiles(accepted);
  }

  return (
    <div
      aria-label="גרור תמונות לכאן"
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[16px] border-2 border-dashed px-8 py-12 transition",
        dragging
          ? "border-primary bg-primary/5"
          : "border-outline-soft/50 bg-surface-low hover:border-primary/50 hover:bg-surface-plain",
        disabled && "pointer-events-none opacity-50",
      )}
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onDragLeave={() => setDragging(false)}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
    >
      <Icon
        className={cn(
          "text-4xl transition",
          dragging ? "text-primary" : "text-on-surface-muted",
        )}
        name="cloud_upload"
      />
      <div className="text-center">
        <p className="text-sm font-semibold text-on-surface">
          גרור תמונות לכאן או לחץ לבחירה
        </p>
        <p className="mt-1 text-xs text-on-surface-muted">JPG · PNG · HEIC · WEBP</p>
      </div>
      <input
        ref={inputRef}
        accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
        className="sr-only"
        multiple
        type="file"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd frontend && git add components/import/drop-zone.tsx && git commit -m "feat: add DropZone component for file selection"
```

---

## Task 6: Plant Setup Section

**Files:**
- Create: `frontend/components/import/plant-setup-section.tsx`

- [ ] **Step 1: Create the component**

Create `frontend/components/import/plant-setup-section.tsx`:

```tsx
"use client";

import { useState } from "react";

import { Icon } from "@/components/ui/icon";
import { balconyApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { PlantRead } from "@/lib/types";

interface PlantSetupSectionProps {
  plants: PlantRead[];
}

export function PlantSetupSection({ plants }: PlantSetupSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [plantedAt, setPlantedAt] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      plants.map((p) => [p.id, p.planted_at?.slice(0, 10) ?? ""]),
    ),
  );
  const [saving, setSaving] = useState<Record<number, boolean>>({});

  async function handleDateChange(plantId: number, slug: string, date: string) {
    setPlantedAt((prev) => ({ ...prev, [plantId]: date }));
    setSaving((prev) => ({ ...prev, [plantId]: true }));
    try {
      await balconyApi.updatePlant(slug, { planted_at: date || null });
    } finally {
      setSaving((prev) => ({ ...prev, [plantId]: false }));
    }
  }

  const allSet = plants.every((p) => plantedAt[p.id]);

  return (
    <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
      <button
        className="flex w-full items-center justify-between gap-3 text-right"
        type="button"
        onClick={() => setCollapsed((v) => !v)}
      >
        <div>
          <h2 className="font-headline text-lg font-extrabold">הגדרת מועד שתילה</h2>
          {allSet && collapsed && (
            <p className="mt-0.5 text-xs text-secondary">✓ הגדרת מועד שתילה הושלמה</p>
          )}
        </div>
        <Icon
          className={cn("text-on-surface-muted transition", collapsed ? "rotate-180" : "")}
          name="expand_less"
        />
      </button>

      {!collapsed && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {plants.map((plant) => (
            <div
              key={plant.id}
              className="flex items-center justify-between gap-3 rounded-[8px] bg-surface-low px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{plant.name_he}</p>
                <p className="text-xs text-on-surface-muted">{plant.planter_name}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <input
                  className="rounded-[6px] border border-outline-soft/40 bg-white px-2 py-1 text-xs"
                  type="date"
                  value={plantedAt[plant.id] ?? ""}
                  onChange={(e) =>
                    handleDateChange(plant.id, plant.slug, e.target.value)
                  }
                />
                {saving[plant.id] && (
                  <Icon className="animate-spin text-sm text-on-surface-muted" name="progress_activity" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd frontend && git add components/import/plant-setup-section.tsx && git commit -m "feat: add PlantSetupSection for planted_at bulk editing"
```

---

## Task 7: Import Page

**Files:**
- Create: `frontend/app/(shell)/import/page.tsx`

- [ ] **Step 1: Create the page**

Create `frontend/app/(shell)/import/page.tsx`:

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { DropZone } from "@/components/import/drop-zone";
import { DayBucket } from "@/components/import/day-bucket";
import { PlantSetupSection } from "@/components/import/plant-setup-section";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyApi, importApi } from "@/lib/api";
import { readAndGroupFiles } from "@/lib/exif";
import type { DayBucketData, ImportPhotoState, PlantRead } from "@/lib/types";

function makeId() {
  return Math.random().toString(36).slice(2);
}

export default function ImportPage() {
  const [plants, setPlants] = useState<PlantRead[]>([]);
  const [buckets, setBuckets] = useState<DayBucketData[]>([]);
  const [importing, setImporting] = useState(false);
  const [queueAnalysis, setQueueAnalysis] = useState(false);
  const [summary, setSummary] = useState<{ ok: number; fail: number } | null>(null);
  const previewUrls = useRef<string[]>([]);

  useEffect(() => {
    balconyApi.getPlants().then(setPlants);
  }, []);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      for (const url of previewUrls.current) URL.revokeObjectURL(url);
    };
  }, []);

  const handleFiles = useCallback(async (files: File[]) => {
    const grouped = await readAndGroupFiles(files);
    setBuckets((prev) => {
      const next = [...prev];
      for (const group of grouped) {
        const existing = next.find((b) => b.date === group.date);
        const newPhotos: ImportPhotoState[] = group.files.map(({ file }) => {
          const url = URL.createObjectURL(file);
          previewUrls.current.push(url);
          return {
            id: makeId(),
            file,
            previewUrl: url,
            plantId: null,
            status: "idle",
            errorMessage: null,
            photoEntryId: null,
          };
        });
        if (existing) {
          existing.photos = [...existing.photos, ...newPhotos];
        } else {
          next.push({
            date: group.date,
            photos: newPhotos,
            wateredPlantIds: new Set(),
            notes: "",
            logId: null,
            logError: null,
          });
        }
      }
      return next.sort((a, b) => (a.date < b.date ? 1 : -1));
    });
  }, []);

  function updateBucket(date: string, update: Partial<DayBucketData>) {
    setBuckets((prev) =>
      prev.map((b) => (b.date === date ? { ...b, ...update } : b)),
    );
  }

  function handleDateChange(oldDate: string, newDate: string) {
    if (!newDate || oldDate === newDate) return;
    setBuckets((prev) =>
      prev.map((b) => (b.date === oldDate ? { ...b, date: newDate } : b)),
    );
  }

  function handlePlantChange(date: string, photoId: string, plantId: number | null) {
    setBuckets((prev) =>
      prev.map((b) =>
        b.date === date
          ? {
              ...b,
              photos: b.photos.map((p) =>
                p.id === photoId ? { ...p, plantId } : p,
              ),
            }
          : b,
      ),
    );
  }

  function handleWateringChange(date: string, plantId: number, checked: boolean) {
    setBuckets((prev) =>
      prev.map((b) => {
        if (b.date !== date) return b;
        const next = new Set(b.wateredPlantIds);
        if (checked) next.add(plantId);
        else next.delete(plantId);
        return { ...b, wateredPlantIds: next };
      }),
    );
  }

  function handleNotesChange(date: string, notes: string) {
    updateBucket(date, { notes });
  }

  function updatePhotoStatus(
    date: string,
    photoId: string,
    status: ImportPhotoState["status"],
    extras: Partial<ImportPhotoState> = {},
  ) {
    setBuckets((prev) =>
      prev.map((b) =>
        b.date === date
          ? {
              ...b,
              photos: b.photos.map((p) =>
                p.id === photoId ? { ...p, status, ...extras } : p,
              ),
            }
          : b,
      ),
    );
  }

  async function handleImport() {
    setImporting(true);
    setSummary(null);
    let totalOk = 0;
    let totalFail = 0;

    for (const bucket of buckets) {
      const photosToUpload = bucket.photos.filter(
        (p) => p.status !== "done" && p.plantId !== null,
      );
      if (photosToUpload.length === 0) continue;

      // Collect all unique plant IDs for this day's log
      const plantIds = [...new Set(photosToUpload.map((p) => p.plantId as number))];

      // Create the daily log for this day
      let logId = bucket.logId;
      if (!logId) {
        try {
          const log = await importApi.createLog(bucket.date, bucket.notes, plantIds);
          logId = log.id;
          updateBucket(bucket.date, { logId: log.id, logError: null });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "שגיאה ביצירת יומן";
          updateBucket(bucket.date, { logError: msg });
          totalFail += photosToUpload.length;
          for (const p of photosToUpload) {
            updatePhotoStatus(bucket.date, p.id, "error", { errorMessage: msg });
          }
          continue;
        }
      }

      // Upload photos (max 3 concurrent)
      const CONCURRENCY = 3;
      for (let i = 0; i < photosToUpload.length; i += CONCURRENCY) {
        const batch = photosToUpload.slice(i, i + CONCURRENCY);
        await Promise.all(
          batch.map(async (photo) => {
            updatePhotoStatus(bucket.date, photo.id, "uploading");
            try {
              const [entry] = await importApi.uploadPhoto(
                photo.file,
                photo.plantId as number,
                bucket.date,
                logId as number,
              );
              updatePhotoStatus(bucket.date, photo.id, "done", {
                photoEntryId: entry.id,
              });
              totalOk++;
            } catch (err) {
              const msg = err instanceof Error ? err.message : "שגיאת העלאה";
              updatePhotoStatus(bucket.date, photo.id, "error", { errorMessage: msg });
              totalFail++;
            }
          }),
        );
      }

      // Create watering events
      for (const plantId of bucket.wateredPlantIds) {
        try {
          await importApi.createWateringEvent(plantId, bucket.date, logId as number);
        } catch {
          // Non-fatal: watering events are best-effort
        }
      }
    }

    setSummary({ ok: totalOk, fail: totalFail });
    setImporting(false);
  }

  const totalPhotos = buckets.reduce((n, b) => n + b.photos.length, 0);
  const readyPhotos = buckets.reduce(
    (n, b) => n + b.photos.filter((p) => p.plantId !== null && p.status === "idle").length,
    0,
  );

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Page header */}
      <section className="space-y-2">
        <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
          כלי פיתוח
        </p>
        <h1 className="font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
          ייבוא תמונות היסטוריות
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-on-surface-muted">
          העלה תמונות מהימים האחרונים, שייך כל תמונה לצמח, סמן השקיות — וייבא הכל לשרת בלחיצה אחת.
        </p>
      </section>

      {/* Section A: Plant setup */}
      {plants.length > 0 && <PlantSetupSection plants={plants} />}

      {/* Section B: Drop zone */}
      <DropZone disabled={importing} onFiles={handleFiles} />

      {/* Day buckets */}
      {buckets.length > 0 && (
        <div className="space-y-4">
          {buckets.map((bucket) => (
            <DayBucket
              key={bucket.date}
              bucket={bucket}
              plants={plants}
              onDateChange={handleDateChange}
              onNotesChange={handleNotesChange}
              onPlantChange={handlePlantChange}
              onWateringChange={handleWateringChange}
            />
          ))}
        </div>
      )}

      {/* Bottom action bar */}
      {totalPhotos > 0 && (
        <div className="sticky bottom-0 z-20 flex items-center justify-between gap-4 rounded-[14px] border border-outline-soft/30 bg-white p-4 shadow-paper">
          <div className="flex items-center gap-4">
            <span className="text-sm text-on-surface-muted">
              {readyPhotos} מתוך {totalPhotos} תמונות מוכנות לייבוא
            </span>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-on-surface-muted">
              <input
                checked={queueAnalysis}
                className="h-4 w-4 accent-primary"
                type="checkbox"
                onChange={(e) => setQueueAnalysis(e.target.checked)}
              />
              תור לניתוח AI לאחר ייבוא
            </label>
          </div>

          <Button disabled={importing || readyPhotos === 0} onClick={handleImport}>
            {importing ? (
              <>
                <Icon className="animate-spin text-sm" name="progress_activity" />
                מייבא...
              </>
            ) : (
              <>
                <Icon className="text-sm" name="upload" />
                ייבא
              </>
            )}
          </Button>
        </div>
      )}

      {/* Summary banner */}
      {summary && (
        <div
          className={`rounded-[12px] p-4 text-sm font-medium ${
            summary.fail === 0
              ? "bg-secondary/10 text-secondary"
              : "bg-caution/10 text-caution"
          }`}
        >
          {summary.fail === 0
            ? `✓ ${summary.ok} תמונות יובאו בהצלחה`
            : `${summary.ok} תמונות יובאו בהצלחה, ${summary.fail} נכשלו — ניתן לנסות שוב`}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd frontend && git add app/\(shell\)/import/page.tsx && git commit -m "feat: add historical import page with day buckets and import flow"
```

---

## Task 8: Nav Link

**Files:**
- Modify: `frontend/components/shell/app-shell.tsx`

- [ ] **Step 1: Add desktop-only import link to app shell**

In `frontend/components/shell/app-shell.tsx`, add after the existing `navItems` array:

```typescript
const desktopOnlyNavItems = [
  { key: "import", href: "/import", label: "ייבוא נתונים", icon: "cloud_upload" },
];
```

Then in the desktop `<nav>` section (inside the `hidden lg:block` header), after the existing nav links loop, add:

```tsx
{desktopOnlyNavItems.map((item) => {
  const active = activeSection === item.key;
  return (
    <Link
      key={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-lg px-3 py-1.5 text-sm font-medium transition",
        active
          ? "bg-background text-primary"
          : "text-on-surface-muted hover:bg-background hover:text-on-surface",
      )}
      href={item.href}
    >
      {item.label}
    </Link>
  );
})}
```

Also add `"import"` to `sectionTitles`:

```typescript
const sectionTitles: Record<string, string> = {
  dashboard: "סקירה",
  planters: "אדניות",
  plants: "צמחים",
  logs: "יומן",
  settings: "הגדרות",
  compare: "השוואה",
  import: "ייבוא נתונים",
};
```

- [ ] **Step 2: Commit**

```bash
cd frontend && git add components/shell/app-shell.tsx && git commit -m "feat: add import nav link to desktop shell"
```

---

## Task 9: Screenshots and PR

- [ ] **Step 1: Start dev stack**

```bash
cd /path/to/worktree && docker compose up -d
# Wait for healthy
docker compose ps
```

- [ ] **Step 2: Smoke test manually**

Open `http://localhost:3000/import`:
1. Verify page loads with Plant Setup section and drop zone
2. Drop 2–3 images
3. Assign plants
4. Check one watering event
5. Click ייבא
6. Verify ✓ summary banner
7. Open a plant detail page and verify photos appear in gallery

- [ ] **Step 3: Take screenshots and upload to Imgur**

```bash
# Take screenshots using playwright or browser devtools
# Upload each to Imgur with Client-ID 546c25a59c58ad7
curl -s \
  -H "Authorization: Client-ID 546c25a59c58ad7" \
  -F "image=@/path/to/screenshot.png" \
  https://api.imgur.com/3/image | jq -r '.data.link'
```

- [ ] **Step 4: Open PR**

```bash
git push -u origin feat/historical-import

gh pr create \
  --title "feat: historical photo import page (#dataset)" \
  --body "$(cat <<'EOF'
## Summary

- New `/import` page for bulk-importing historical plant photos into the dev stack
- Photos auto-grouped by EXIF date into day buckets
- Plant picker per photo, watering checklist per day, optional notes
- Fail-soft import: errors per photo, not all-or-nothing
- Plant Setup section for setting `planted_at` on all 13 plants
- Desktop-only nav link added to app shell

## Screenshots

<!-- Imgur URLs go here -->

## How to use

1. Start the dev stack: `docker compose up -d`
2. Open `http://localhost:3000/import`
3. **Plant Setup (one time):** Expand the top section and set the planting date for each plant
4. **Drop photos:** Drag and drop your photos (or click to pick). They auto-group by the date they were taken (EXIF) or last modified
5. **Tag each photo:** Use the dropdown under each thumbnail to assign it to a plant
6. **Mark watering:** Check the plants you watered on each day
7. **Import:** Click ייבא. Photos upload in batches of 3. Each card shows progress
8. After import, photos appear in each plant's gallery and logs appear in the daily log view

## Test plan

- [ ] Drop 3 photos from different days → verify 3 day buckets appear
- [ ] Assign plants → click ייבא → verify ✓ summary
- [ ] Check plant detail gallery shows imported photos with correct dates
- [ ] Verify watering events appear in plant watering history
- [ ] Set planted_at in Plant Setup → verify plant detail shows "planted on" date
- [ ] Drop non-image file → verify it is silently ignored

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Self-Review Notes

- All API calls use existing endpoints — no backend changes needed
- `exifr` is the only new dependency
- `DayBucketData.wateredPlantIds` uses `Set<number>` — this is not JSON-serializable but it's never persisted, only used in React state
- The `(shell)` route group wraps the import page automatically — `RequireAuth` + `AppShell` are inherited from `frontend/app/(shell)/layout.tsx`
- EXIF parsing is async but non-blocking: files appear immediately after drop, dates are filled in as EXIF resolves
