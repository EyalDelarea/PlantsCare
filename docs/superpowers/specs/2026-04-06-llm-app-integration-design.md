# LLM App Integration Design

**Date:** 2026-04-06
**Depends on:** `2026-04-06-ollama-llm-integration-design.md` (adapters must be implemented first)

## Goal

Wire the real LLM analysis into the app end-to-end: auto-trigger on photo upload, run a structured chain-of-thought analysis via Gemma 4, persist results, and show a live "analyzing..." badge on the plant detail page that updates automatically when done.

---

## Architecture Overview

```
POST /api/photos
  └── stores photos (existing)
  └── creates AIAnalysis(status="pending") (existing, but currently writes fake data)
  └── enqueues run_analysis.delay(analysis_id)   ← NEW

Celery: run_analysis(analysis_id)
  └── loads AIAnalysis + Plant + Photos from DB   ← NEW
  └── builds AnalysisRequest with full context    ← NEW
  └── calls OllamaAdapter.analyze()               ← uses existing adapter
  └── writes AnalysisResult → AIAnalysis(status="done")  ← NEW
  └── upserts PlantStatusHistory entry            ← NEW

GET /api/analyses/{analysis_id}                   ← NEW endpoint
  └── returns AIAnalysis fields + status

POST /api/analyses/{analysis_id}/retry            ← NEW endpoint
  └── re-enqueues the task, resets status="pending"

Frontend: PlantDetailPage (server component)
  └── fetches plant + latest analysis_id + status
  └── mounts <AnalysisPoller analysis_id status>  ← NEW client component (only if pending)

<AnalysisPoller>
  └── polls GET /api/analyses/{analysis_id} every 5s
  └── on status="done" → router.refresh()
  └── on status="error" → shows retry button
  └── while pending → shows pulsing "מנתח..." badge on AI card
```

---

## Backend Changes

### 1. `backend/app/tasks/analysis.py` — rewrite

Current: takes a generic `payload: dict`, calls `AnalysisService`, returns a dict. Never called anywhere.

New: takes `analysis_id: int`, loads full context from DB, runs real analysis, persists result.

```python
@celery_app.task(name="app.tasks.analysis.run_analysis")
def run_analysis(analysis_id: int) -> None:
```

Steps inside the task:
1. Open a DB session
2. Load `AIAnalysis` by id — if not found, log and return
3. Set `analysis.status = "running"`, commit (prevents double-runs)
4. Load associated `Plant` (via `analysis.plant_id`) with care_profile
5. Load photo storage keys: query `PhotoEntry` where `daily_log_id = analysis.daily_log_id` and `plant_id = analysis.plant_id`, take the 3 most recent
6. Load last 3 `PlantStatusHistory` entries for the plant — format as plain text: `"2026-04-01: בריא — פריחה טובה"`
7. Load last `WateringEvent` for the plant — extract date
8. Build `AnalysisRequest`:
   - `plant_slug`, `plant_name_he`, `plant_name_en`
   - `planter_name` from plant.planter
   - `image_urls` — presigned URLs from `StorageService.get_presigned_url(key)` for each photo key
   - `temperature_c` from latest `DailyLog`
   - `soil_moisture_pct` from `plant.soil_moisture_pct`
   - `sun_hours` from `plant.sun_hours`
   - `extra_context`: `{ "care_watering": ..., "care_heat": ..., "care_light": ..., "recent_history": "...", "last_watered": "..." }`
9. Call `AnalysisService().analyze(request)`
10. On success: write all fields to `analysis`, set `status="done"`, upsert `PlantStatusHistory`
11. On exception: set `analysis.status = "error"`, `analysis.raw_response = str(exception)`, commit

Error handling: never raise from the task — always catch and persist the error state.

### 2. `backend/app/api/photos.py` — trigger task

After `db.commit()` at the end of `upload_photos`, add:

```python
from app.tasks.analysis import run_analysis
# get the analysis id that _upsert_initial_review created
analysis = db.execute(
    select(AIAnalysis)
    .where(AIAnalysis.daily_log_id == log.id, AIAnalysis.plant_id == plant.id)
    .order_by(AIAnalysis.id.desc())
).scalars().first()
if analysis:
    run_analysis.delay(analysis.id)
```

`_upsert_initial_review` keeps writing `status="pending"` (remove the `status="done"` line it currently sets). The task will overwrite it.

### 3. `backend/app/api/balcony.py` — expose `analysis_id`

`PlantDetailRead` and `_build_plant_detail` need to include `analysis_id: int | None` so the frontend knows which ID to poll. Add to the schema and the `base.update({...})` dict.

### 4. New API endpoints — `backend/app/api/analyses.py`

**`GET /api/analyses/{analysis_id}`**

Returns a new schema `AIAnalysisRead`:
```python
class AIAnalysisRead(BaseModel):
    id: int
    status: str          # "pending" | "running" | "done" | "error"
    ai_summary: str | None
    observations: list[str]
    issues: list[str]
    recommended_action: str | None
    uncertainty: str | None
    confidence: float | None
    follow_up_questions: list
    created_at: datetime
```

**`POST /api/analyses/{analysis_id}/retry`**

Resets `status="pending"`, clears `raw_response`, commits, re-enqueues `run_analysis.delay(analysis_id)`. Returns `AIAnalysisRead`.

### 5. `backend/app/llm/prompt.py` — update prompt to chain-of-thought

Replace the current Hebrew-only prompt with the English chain-of-thought structure. Inject `extra_context` fields (`care_watering`, `care_heat`, `care_light`, `recent_history`, `last_watered`) from `request.extra_context`. Request Hebrew strings for user-facing output fields in the JSON.

New prompt structure:
```
You are an expert plant care specialist for urban balcony gardens in Israel.

PLANT CONTEXT:
- Name: {plant_name_he} ({plant_name_en})
- Location: {planter_name}
- Last watered: {last_watered}
- Temperature: {temperature_c}°C | Soil moisture: {soil_moisture_pct}% | Sun hours: {sun_hours}h
- Care profile: Watering={care_watering} | Heat={care_heat} | Light={care_light}
{notes_block}

RECENT HISTORY:
{recent_history}

Reason through the following stages before answering:

STAGE 1 — Visual observation:
Describe exactly what you see in the photo(s). Focus on leaves, color, texture, growth pattern, unusual signs.

STAGE 2 — Compare against care profile:
Does the visual state match the plant's known requirements? Identify any mismatches.

STAGE 3 — Historical context:
Is there a trend — improvement, decline, or stable? Does the history explain what you see?

STAGE 4 — Conclusion:
Based on the above reasoning, return ONLY valid JSON (no other text).
Write all user-facing string fields (summary, observations, issues, recommended_action, uncertainty) in Hebrew.

Return this exact JSON shape:
{"status":"healthy|caution|stress|critical","summary":"...","observations":["..."],"issues":["..."],"recommended_action":"...","uncertainty":"...","confidence":0.0,"follow_up_questions":[{"question":"...","reason":"...","options":["..."]}]}
```

`{recent_history}` is `"No history yet."` when empty.
`{notes_block}` is omitted when `request.notes` is None.

---

## Frontend Changes

### 1. `frontend/lib/types.ts` — add `analysis_id` to `PlantDetailRead`

```typescript
export interface PlantDetailRead extends PlantRead {
  analysis_id: number | null;   // ← add
  // ... existing fields
}
```

### 2. `frontend/lib/api.ts` — add analysis fetch

```typescript
getAnalysis: (analysisId: number) => apiRequest<AIAnalysisRead>(`/analyses/${analysisId}`)
retryAnalysis: (analysisId: number) => apiRequest<AIAnalysisRead>(`/analyses/${analysisId}/retry`, { method: "POST" })
```

With new type:
```typescript
export interface AIAnalysisRead {
  id: number;
  status: "pending" | "running" | "done" | "error";
  ai_summary: string | null;
  observations: string[];
  issues: string[];
  recommended_action: string | null;
  uncertainty: string | null;
  confidence: number | null;
  follow_up_questions: unknown[];
  created_at: string;
}
```

### 3. `frontend/components/plants/analysis-poller.tsx` — new client component

```typescript
"use client";
// Props: analysisId: number, initialStatus: string
// - polls GET /api/analyses/{analysisId} every 5s while status is "pending" or "running"
// - on "done": calls router.refresh() and stops polling
// - on "error": stops polling, exposes retry callback
// - Props also include onStatusChange: (status: string) => void — parent uses this to control badge rendering
// - renders: null (no UI itself — all visual feedback is in the parent via onStatusChange)
```

Renders nothing itself. The badge is rendered in the parent based on the status prop passed down.

### 4. `frontend/app/(shell)/plants/[id]/page.tsx` — mount poller + badge

- Add `analysis_id` and `status` to the data fetched from `balconyApi.getPlant()`
- If `analysis?.status` is `"pending"` or `"running"`, render `<AnalysisPoller>` and show a pulsing badge next to the AI card title:

```tsx
<div className="flex items-center gap-3">
  <Icon className="text-tertiary" filled name="auto_awesome" />
  <h2 className="...">תובנות AI</h2>
  {isPending && (
    <span className="animate-pulse rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
      מנתח...
    </span>
  )}
  {isError && (
    <button onClick={retry} className="text-xs text-caution underline">נסה שוב</button>
  )}
</div>
```

---

## Status lifecycle

| Status | Meaning | Frontend badge |
|---|---|---|
| `pending` | Task enqueued, not started | pulsing "מנתח..." |
| `running` | Task actively running | pulsing "מנתח..." |
| `done` | Result saved | none (results displayed) |
| `error` | Task failed | "שגיאה" + retry button |

---

## Out of scope

- Knowledge base / per-species knowledge chunks (separate future task)
- Streaming partial results to the frontend
- Multiple analyses per photo session
- OpenAI / Claude triggering (Ollama is the active provider; others work via config)
