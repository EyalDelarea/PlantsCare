# Historical Photo Import — Design Spec

_Created: 2026-04-09_
_Status: Approved by product owner_

---

## Purpose

A developer-facing bulk import tool that lets the product owner load real historical plant photos into the running dev stack without manual re-entry. Replaces the need for a parallel folder-based dataset by making the app's own DB + MinIO the single source of truth.

This feature ships **before M2** so that real photo history exists in the stack when building M2 features (photo comparison, health scores, unified timeline).

---

## Scope

- New page: `/import`
- Desktop-only (this is a dev/admin tool, not part of the mobile check-in flow)
- No authentication changes — uses the existing JWT session
- No new bulk API endpoint — sequential calls to existing endpoints
- Hebrew UI strings throughout

---

## Page Structure

The page has two independent sections:

### Section A — Plant Setup (collapsible)

A one-time setup grid showing all 13 plants. Each row has:
- Plant name (Hebrew + English)
- Planter label
- `planted_at` date picker (nullable)

Saving is immediate on change via `PATCH /api/plants/{slug}`. Once all plants have a `planted_at` set, the section collapses automatically and shows a "✓ הגדרת מועד שתילה הושלמה" summary line. User can expand it again at any time.

### Section B — Photo Import Grid

1. **Drop zone** — full-width, drag-and-drop or tap-to-pick. Accepts multiple files (JPG, PNG, HEIC). Label: "גרור תמונות לכאן או לחץ לבחירה"

2. **Day buckets** — after files are dropped, the frontend reads EXIF `DateTimeOriginal` from each file (fallback: file last-modified date). Photos are grouped into day buckets, sorted newest-first.

   Each day bucket contains:
   - **Editable date header** — shows the detected date, user can correct it
   - **Photo card grid** — one card per photo showing:
     - Thumbnail preview
     - Plant picker dropdown (all 13 plants, grouped by planter)
     - Upload state indicator: idle / uploading / done ✓ / error ✗
   - **"Watered today" checklist** — all 13 plants as checkboxes, grouped by planter
   - **Notes field** — free text, maps to `DailyLog.user_notes`

3. **Bottom action bar**
   - Photo count summary: "X תמונות מוכנות לייבוא"
   - **"Queue AI analysis after import"** toggle — off by default
   - **"ייבא"** (Import) primary button

---

## Data Flow

Import processes day groups sequentially. Within each group, photos upload in parallel (max 3 concurrent).

### Per day group:
1. `POST /api/logs` with `{ date, user_notes }` → returns `log_id`
   - If this fails: skip all photos in the group, mark them as failed, continue to next day

### Per photo in group:
2. `POST /api/photos` with `{ file, plant_id, capture_date, daily_log_id }` → returns `photo_entry_id`
   - Card transitions: idle → uploading → done ✓ (or error ✗)

### Per watering event (checked plants):
3. `POST /api/watering-events` with `{ plant_id, date }` — one call per checked plant

### If "Queue AI analysis" toggle is on:
4. After each successful photo upload, trigger analysis immediately (same signal as M1 instant-review flow)

### planted_at:
- Saves independently via `PATCH /api/plants/{id}` on date picker change in Section A
- Not connected to the import flow

---

## Error Handling

- **Per-photo failure:** card shows red error badge + "נסה שוב" retry button. Import continues for remaining photos.
- **Log creation failure:** entire day group shows error state. Retry button re-attempts log creation + all photos in that group.
- **Post-import summary banner:** "X תמונות יובאו בהצלחה, Y נכשלו — לחץ לנסות שוב"
- Import is fail-soft: a failure in one day group never blocks other groups.

---

## Upload State Per Card

```
idle → uploading → done
                 ↘ error → (retry) → uploading → done
```

---

## Out of Scope

- Duplicate detection (same photo uploaded twice)
- Editing or deleting imported records from this page
- Mobile camera capture
- Bulk delete / undo import
- Any changes to existing API endpoints

---

## Key Files (for implementing agent)

**Frontend:**
- New: `frontend/app/import/page.tsx` — page component
- New: `frontend/lib/exif.ts` — EXIF date extraction utility (pure function)
- New: `frontend/components/import/` — drop zone, day bucket, photo card components
- Existing: `frontend/lib/api.ts` — all API calls go through here (add import-related calls)
- Existing: `frontend/lib/types.ts` — reuse existing `Plant`, `Planter`, `PhotoEntry` types

**Backend:** No changes required. All needed endpoints already exist:
- `POST /api/photos`
- `POST /api/logs`
- `POST /api/watering-events`
- `PATCH /api/plants/{slug}`

---

## Testing

- **Unit test:** `frontend/lib/exif.ts` — grouping logic: given N files with mixed EXIF dates, produces correct day buckets
- **Manual smoke test:** drop 3 photos from different days, assign plants, mark one watering event, hit import, verify records appear on the plant detail and log pages
- No new backend tests needed (endpoints are already covered)

---

## Hebrew Strings Reference

| Key | Hebrew |
|-----|--------|
| Drop zone label | גרור תמונות לכאן או לחץ לבחירה |
| Import button | ייבא |
| AI analysis toggle | תור לניתוח AI לאחר ייבוא |
| Watered today label | הושקה היום |
| Notes placeholder | הערות ליום זה... |
| Plant setup done | ✓ הגדרת מועד שתילה הושלמה |
| Import summary (success) | X תמונות יובאו בהצלחה |
| Import summary (partial) | X תמונות יובאו בהצלחה, Y נכשלו — לחץ לנסות שוב |
| Retry button | נסה שוב |
| Photos ready | X תמונות מוכנות לייבוא |
