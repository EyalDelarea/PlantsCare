# Analysis Timeout Fix & Visibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix AI analysis timing out on local Ollama (gemma4:26b) and add a panel on the plant page showing all queued analyses with their individual statuses and retry buttons.

**Architecture:** Two independent fixes. (1) The timeout is an httpx 120s limit in the Ollama adapter — raise it to 600s, add a Celery soft time limit above that so tasks always terminate cleanly and write an `error` status. (2) Visibility: add `GET /plants/{slug}/analyses` returning all analyses sorted newest-first, a new `AnalysisHistoryPanel` client component that polls while any item is active, and wire it into the plant page below the AI card.

**Tech Stack:** Python/FastAPI/Celery/httpx (backend), Next.js/React/TypeScript (frontend), SQLite for tests.

---

## Background: What Already Exists

- `backend/app/llm/ollama.py` — calls Ollama via httpx with `timeout=120`
- `backend/app/tasks/celery_app.py` — Celery config, no time limits set
- `backend/app/tasks/analysis.py` — `run_analysis` Celery task; catches `Exception` and writes `status="error"` + `raw_response=str(exc)`
- `backend/app/api/analyses.py` — `_serialize_analysis` helper, `GET /{id}`, `POST /{id}/retry`; `AIAnalysisRead` schema lives here
- `backend/app/api/balcony.py` — plant routes; `POST /plants/{slug}/analyse` (just added) queues all log analyses
- `frontend/components/plants/analysis-poller.tsx` — polls a single `analysis_id` every 5s
- `frontend/components/plants/ai-card-header.tsx` — shows the latest analysis status badge + retry button
- `frontend/lib/types.ts:83` — `AIAnalysisRead` interface

---

## File Map

| File | Change |
|------|--------|
| `backend/app/llm/ollama.py` | Raise httpx timeouts: connect 30s, read 600s |
| `backend/app/tasks/celery_app.py` | Add `task_soft_time_limit=600, task_time_limit=660` |
| `backend/app/tasks/analysis.py` | Catch `SoftTimeLimitExceeded`, write clean error status |
| `backend/app/api/balcony.py` | Add `GET /plants/{slug}/analyses` endpoint |
| `backend/tests/test_api_analyses.py` | Tests for timeout error message and analyses list |
| `frontend/lib/api.ts` | Add `getPlantAnalyses(slug)` |
| `frontend/lib/types.ts` | Add `capture_date` field to `AIAnalysisRead` |
| `frontend/components/plants/analysis-history-panel.tsx` | New component — list of analyses, per-item status + retry |
| `frontend/app/(shell)/plants/[id]/page.tsx` | Render `AnalysisHistoryPanel` below AI card |

---

## Task 1: Fix Ollama HTTP timeout

**Files:**
- Modify: `backend/app/llm/ollama.py:17,48,52`

- [ ] **Step 1: Write the failing test**

Add to `backend/tests/llm/test_ollama.py` (create if it doesn't exist — check with `ls backend/tests/llm/`):

```python
# backend/tests/llm/test_ollama.py
from app.llm.ollama import OllamaAdapter
import httpx


def test_ollama_uses_long_read_timeout(monkeypatch):
    captured = {}

    class FakeClient:
        def __init__(self, **kwargs):
            captured.update(kwargs)

        def __enter__(self): return self
        def __exit__(self, *a): pass

        def post(self, url, **kwargs):
            captured["post_timeout"] = kwargs.get("timeout")
            raise httpx.ConnectError("not running")

    monkeypatch.setattr("app.llm.ollama.httpx.Client", FakeClient)

    adapter = OllamaAdapter(base_url="http://localhost:11434", model="test")
    try:
        from app.llm.base import AnalysisRequest
        adapter.analyze(AnalysisRequest(prompt="test", image_urls=[], plant_name="x", species="x"))
    except RuntimeError:
        pass

    timeout = captured.get("timeout")
    assert timeout is not None
    assert timeout >= 600, f"Expected timeout >= 600s for local model, got {timeout}"
```

- [ ] **Step 2: Run to verify it fails**

```bash
cd backend
python -m pytest tests/llm/test_ollama.py::test_ollama_uses_long_read_timeout -v
```

Expected: FAIL — `AssertionError: Expected timeout >= 600s for local model, got 120`

- [ ] **Step 3: Update ollama.py**

In `backend/app/llm/ollama.py`, replace both timeout values:

```python
def analyze(self, request: AnalysisRequest) -> AnalysisResult:
    payload = self._build_payload(request)

    try:
        timeout = httpx.Timeout(connect=30.0, read=600.0, write=30.0, pool=30.0)
        with httpx.Client(timeout=timeout) as client:
            response = client.post(
                f"{self.base_url}/api/chat",
                json=payload,
                timeout=timeout,
            )
            try:
                response.raise_for_status()
            except httpx.HTTPStatusError as exc:
                if exc.response.status_code == 404:
                    raise RuntimeError(
                        f"Model {self.model} not found. Run: ollama pull {self.model}"
                    ) from exc
                raise
    except httpx.ConnectError as exc:
        raise RuntimeError(
            f"Ollama is not running at {self.base_url}. Start it with: ollama serve"
        ) from exc

    raw = response.json().get("message", {}).get("content", "")
    return parse_analysis_response(raw, provider=self.provider_name)
```

- [ ] **Step 4: Run test to verify it passes**

```bash
python -m pytest tests/llm/test_ollama.py::test_ollama_uses_long_read_timeout -v
```

Expected: PASS

- [ ] **Step 5: Run full test suite**

```bash
python -m pytest -q
```

Expected: all pass

- [ ] **Step 6: Commit**

```bash
git add backend/app/llm/ollama.py backend/tests/llm/test_ollama.py
git commit -m "fix: raise Ollama HTTP timeout to 600s read for local model inference"
```

---

## Task 2: Add Celery task time limit and handle graceful timeout

**Files:**
- Modify: `backend/app/tasks/celery_app.py:44`
- Modify: `backend/app/tasks/analysis.py:329`
- Modify: `backend/app/services/analysis_errors.py`

The Celery soft limit fires `SoftTimeLimitExceeded` inside the task 60s before the hard limit kills the worker process. We catch it and write a clean `error` status.

- [ ] **Step 1: Write the failing test**

Add to `backend/tests/test_analysis_task.py`:

```python
def test_soft_time_limit_sets_error_status(db, monkeypatch):
    from celery.exceptions import SoftTimeLimitExceeded
    from app.models import AIAnalysis, Plant, Planter, Balcony, User
    from app.tasks.analysis import run_analysis

    user = User(username="u", hashed_password="x")
    db.add(user)
    db.flush()
    balcony = Balcony(name="B", location="TLV", orientation="S", user_id=user.id)
    db.add(balcony)
    db.flush()
    planter = Planter(balcony_id=balcony.id, name="P", order_index=0)
    db.add(planter)
    db.flush()
    plant = Plant(
        slug="p", planter_id=planter.id, position_index=0,
        position_label="ימין", name_en="P", name_he="פ", species="S",
    )
    db.add(plant)
    db.flush()
    analysis = AIAnalysis(plant_id=plant.id, planter_id=planter.id, status="pending")
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    def raise_soft_limit(request):
        raise SoftTimeLimitExceeded()

    monkeypatch.setattr("app.tasks.analysis.AnalysisService.analyze", raise_soft_limit)

    run_analysis(analysis.id)

    db.refresh(analysis)
    assert analysis.status == "error"
    assert analysis.raw_response is not None
    assert "timeout" in analysis.raw_response.lower() or "time" in analysis.raw_response.lower()
```

- [ ] **Step 2: Run to verify it fails**

```bash
python -m pytest tests/test_analysis_task.py::test_soft_time_limit_sets_error_status -v
```

Expected: FAIL — `SoftTimeLimitExceeded` is not caught, so `status` stays `"running"`

- [ ] **Step 3: Update analysis.py to catch SoftTimeLimitExceeded**

In `backend/app/tasks/analysis.py`, update the `run_analysis` function:

```python
@celery_app.task(name="app.tasks.analysis.run_analysis")
def run_analysis(analysis_id: int) -> None:
    try:
        from celery.exceptions import SoftTimeLimitExceeded as _SoftTimeLimitExceeded
    except ImportError:
        _SoftTimeLimitExceeded = None  # type: ignore[assignment,misc]

    with SessionLocal() as db:
        analysis: Optional[AIAnalysis] = db.get(AIAnalysis, analysis_id)
        if analysis is None:
            return

        analysis.status = "running"
        db.commit()

        try:
            request = _build_request(db, analysis)
            result = AnalysisService().analyze(request)
            _save_result(db, analysis, result)
            db.commit()
        except Exception as exc:
            db.rollback()
            failed_analysis = db.get(AIAnalysis, analysis_id)
            if failed_analysis is None:
                return
            failed_analysis.status = "error"
            if _SoftTimeLimitExceeded is not None and isinstance(exc, _SoftTimeLimitExceeded):
                failed_analysis.raw_response = "SoftTimeLimitExceeded: task exceeded time limit"
            else:
                failed_analysis.raw_response = str(exc)
            db.commit()
```

- [ ] **Step 4: Update analysis_errors.py to recognise the new message**

In `backend/app/services/analysis_errors.py`, the existing `"timeout" in normalized` branch already catches `SoftTimeLimitExceeded` (because `"timeout"` appears in the message). Verify:

```bash
python -c "
from app.services.analysis_errors import simplify_analysis_error
msg = simplify_analysis_error('SoftTimeLimitExceeded: task exceeded time limit')
assert msg == 'בדיקת ה-AI נתקעה בגלל timeout. אפשר לנסות שוב.', msg
print('OK:', msg)
"
```

Expected: `OK: בדיקת ה-AI נתקעה בגלל timeout. אפשר לנסות שוב.`

- [ ] **Step 5: Add task_soft_time_limit to Celery config**

In `backend/app/tasks/celery_app.py`, update `celery_app.conf.update(...)`:

```python
    celery_app.conf.update(
        task_default_queue="balcony",
        task_serializer="json",
        result_serializer="json",
        accept_content=["json"],
        timezone="Asia/Jerusalem",
        enable_utc=False,
        task_track_started=True,
        broker_connection_retry_on_startup=True,
        task_soft_time_limit=600,
        task_time_limit=660,
    )
```

- [ ] **Step 6: Run all tests**

```bash
python -m pytest -q
```

Expected: all pass

- [ ] **Step 7: Commit**

```bash
git add backend/app/llm/ollama.py backend/app/tasks/celery_app.py backend/app/tasks/analysis.py backend/tests/test_analysis_task.py
git commit -m "fix: add Celery time limits and handle SoftTimeLimitExceeded in analysis task"
```

---

## Task 3: Add GET /plants/{slug}/analyses endpoint

**Files:**
- Modify: `backend/app/api/balcony.py`
- Modify: `backend/tests/test_api_read.py`

Returns all `AIAnalysis` records for a plant, newest first. Reuses `_serialize_analysis` from `analyses.py`.

- [ ] **Step 1: Write the failing test**

Add to `backend/tests/test_api_read.py`:

```python
def test_get_plant_analyses_returns_list(client, db):
    from app.models import AIAnalysis, Balcony, Plant, Planter, User

    user = User(username="u2", hashed_password="x")
    db.add(user)
    db.flush()
    balcony = Balcony(name="B", location="TLV", orientation="S", user_id=user.id)
    db.add(balcony)
    db.flush()
    planter = Planter(balcony_id=balcony.id, name="P", order_index=0)
    db.add(planter)
    db.flush()
    plant = Plant(
        slug="test-analyses-plant",
        planter_id=planter.id,
        position_index=0,
        position_label="ימין",
        name_en="T",
        name_he="ט",
        species="S",
    )
    db.add(plant)
    db.flush()

    for status in ("done", "error", "pending"):
        db.add(AIAnalysis(plant_id=plant.id, planter_id=planter.id, status=status))
    db.commit()

    resp = client.get("/api/plants/test-analyses-plant/analyses")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 3
    statuses = [item["status"] for item in data]
    assert set(statuses) == {"done", "error", "pending"}


def test_get_plant_analyses_returns_404_for_unknown_plant(client, db):
    resp = client.get("/api/plants/no-such-plant/analyses")
    assert resp.status_code == 404
```

- [ ] **Step 2: Run to verify it fails**

```bash
python -m pytest tests/test_api_read.py::test_get_plant_analyses_returns_list tests/test_api_read.py::test_get_plant_analyses_returns_404_for_unknown_plant -v
```

Expected: FAIL — 404 (route doesn't exist yet)

- [ ] **Step 3: Add the endpoint to balcony.py**

In `backend/app/api/balcony.py`, add this route after the `read_plant_gallery` route (around line 424). You need to import `_serialize_analysis` first — add to the top of the file:

```python
from app.api.analyses import _serialize_analysis, AIAnalysisRead
```

Then add the route:

```python
@router.get("/plants/{slug}/analyses", response_model=list[AIAnalysisRead])
def read_plant_analyses(slug: str, db: Session = Depends(get_db)) -> list[AIAnalysisRead]:
    plant = _load_plant(db, slug)
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
    analyses = list(
        db.execute(
            select(AIAnalysis)
            .where(AIAnalysis.plant_id == plant.id)
            .order_by(AIAnalysis.created_at.desc(), AIAnalysis.id.desc())
        )
        .scalars()
        .all()
    )
    return [_serialize_analysis(a) for a in analyses]
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
python -m pytest tests/test_api_read.py::test_get_plant_analyses_returns_list tests/test_api_read.py::test_get_plant_analyses_returns_404_for_unknown_plant -v
```

Expected: PASS

- [ ] **Step 5: Run full suite**

```bash
python -m pytest -q
```

Expected: all pass

- [ ] **Step 6: Commit**

```bash
git add backend/app/api/balcony.py backend/tests/test_api_read.py
git commit -m "feat: add GET /plants/{slug}/analyses endpoint returning all analyses newest-first"
```

---

## Task 4: Frontend — wire up analyses list and history panel

**Files:**
- Modify: `frontend/lib/api.ts`
- Create: `frontend/components/plants/analysis-history-panel.tsx`
- Modify: `frontend/app/(shell)/plants/[id]/page.tsx`

The panel shows a row per analysis: date label, status badge, and a retry button for failed ones. It polls the list every 5s while any analysis is `pending` or `running`.

- [ ] **Step 1: Add getPlantAnalyses to the API client**

In `frontend/lib/api.ts`, add after `getPlantGallery`:

```typescript
  getPlantAnalyses: (slug: string) =>
    apiFetch<AIAnalysisRead[]>(`/plants/${slug}/analyses`),
```

`AIAnalysisRead` is already imported from `@/lib/types`.

- [ ] **Step 2: Create the AnalysisHistoryPanel component**

Create `frontend/components/plants/analysis-history-panel.tsx`:

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { balconyApi } from "@/lib/api";
import type { AIAnalysisRead } from "@/lib/types";

const POLL_MS = 5000;
const ACTIVE = new Set(["pending", "running"]);

function statusLabel(status: AIAnalysisRead["status"]) {
  if (status === "pending") return { text: "ממתין", className: "bg-outline-soft/50 text-on-surface-muted" };
  if (status === "running") return { text: "בבדיקה...", className: "bg-tertiary/15 text-caution" };
  if (status === "done")    return { text: "הושלם", className: "bg-secondary/15 text-secondary" };
  return { text: "נכשל", className: "bg-error/10 text-error" };
}

function dateLabel(analysis: AIAnalysisRead) {
  const raw = analysis.created_at;
  if (!raw) return "—";
  const d = new Date(raw);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

interface Props {
  plantSlug: string;
  initialAnalyses: AIAnalysisRead[];
}

export function AnalysisHistoryPanel({ plantSlug, initialAnalyses }: Props) {
  const [analyses, setAnalyses] = useState<AIAnalysisRead[]>(initialAnalyses);
  const [retrying, setRetrying] = useState<Record<number, boolean>>({});
  const router = useRouter();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const hasActive = analyses.some((a) => ACTIVE.has(a.status));

  const refresh = useCallback(async () => {
    try {
      const updated = await balconyApi.getPlantAnalyses(plantSlug);
      setAnalyses(updated);
      const anyActive = updated.some((a) => ACTIVE.has(a.status));
      if (!anyActive) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        router.refresh();
      }
    } catch {
      // ignore transient errors
    }
  }, [plantSlug, router]);

  useEffect(() => {
    if (!hasActive) return;
    intervalRef.current = setInterval(() => { void refresh(); }, POLL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [hasActive, refresh]);

  async function handleRetry(analysisId: number) {
    setRetrying((prev) => ({ ...prev, [analysisId]: true }));
    try {
      const updated = await balconyApi.retryAnalysis(analysisId);
      setAnalyses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      void refresh();
    } catch {
      // leave error state, user can try again
    } finally {
      setRetrying((prev) => ({ ...prev, [analysisId]: false }));
    }
  }

  if (analyses.length === 0) return null;

  return (
    <div className="mt-4 space-y-2">
      <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">היסטוריית ניתוחים</p>
      <ul className="space-y-2">
        {analyses.map((analysis) => {
          const badge = statusLabel(analysis.status);
          return (
            <li
              key={analysis.id}
              className="flex items-center justify-between gap-3 rounded-[1rem] bg-surface-plain px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                >
                  {badge.text}
                </span>
                <span className="text-sm text-on-surface-muted">{dateLabel(analysis)}</span>
                {analysis.ai_summary && (
                  <span className="hidden max-w-[200px] truncate text-sm sm:block">
                    {analysis.ai_summary}
                  </span>
                )}
              </div>
              {analysis.status === "error" && (
                <button
                  className="rounded-full bg-caution/15 px-3 py-1 text-xs font-semibold text-caution transition hover:bg-caution/25 disabled:opacity-50"
                  disabled={retrying[analysis.id]}
                  onClick={() => { void handleRetry(analysis.id); }}
                  type="button"
                >
                  {retrying[analysis.id] ? "שולח..." : "נסה שוב"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
```

- [ ] **Step 3: Fetch analyses in the plant page and render the panel**

In `frontend/app/(shell)/plants/[id]/page.tsx`:

Add the import at the top:

```typescript
import { AnalysisHistoryPanel } from "@/components/plants/analysis-history-panel";
```

Fetch analyses alongside the plant (they're both server-side fetches, run in parallel):

```typescript
  const { id } = await params;
  try {
    const [plant, allAnalyses] = await Promise.all([
      balconyApi.getPlant(id),
      balconyApi.getPlantAnalyses(id).catch(() => []),
    ]);
```

Note: `balconyApi.getPlantAnalyses` doesn't exist yet on the server-side `balconyApi` — wait, `balconyApi` is a shared client used server-side too. It already uses `apiFetch` which works in RSC. So the call is fine. The `.catch(() => [])` prevents a broken analyses list from failing the whole page load.

Then render the panel inside the AI card section, after the existing content, just before `</section>`:

```tsx
              <AnalysisHistoryPanel
                plantSlug={plant.slug}
                initialAnalyses={allAnalyses}
              />
```

The full updated AI card section close (find the `</section>` that closes the AI card):

```tsx
            </section>

            <AnalysisHistoryPanel
              plantSlug={plant.slug}
              initialAnalyses={allAnalyses}
            />
```

Place it **after** the closing `</section>` of the AI card, still inside the right column `<div className="min-w-0 space-y-8 lg:col-span-5">`.

- [ ] **Step 4: Build frontend to verify no type errors**

```bash
cd frontend && npm run build
```

Expected: clean build, no TypeScript errors

- [ ] **Step 5: Commit**

```bash
git add frontend/lib/api.ts frontend/components/plants/analysis-history-panel.tsx frontend/app/\(shell\)/plants/\[id\]/page.tsx
git commit -m "feat: add analysis history panel showing all analyses per plant with polling and retry"
```

---

## Self-Review

**Spec coverage:**
- ✅ Fix timeout — Task 1 raises httpx read timeout from 120s to 600s
- ✅ Long queue support — Task 2 adds Celery time limits above the http timeout so any task that exceeds them fails cleanly instead of dangling in "running"
- ✅ Visibility — Task 3 adds the endpoint, Task 4 adds the UI panel showing every queued analysis, its status, and per-item retry
- ✅ Retry on failed items — AnalysisHistoryPanel has retry button on each `error` row

**Placeholder scan:** No TBDs, no "add appropriate handling" phrases, all code blocks are complete.

**Type consistency:**
- `AIAnalysisRead` — used in `api.ts` (already typed), `AnalysisHistoryPanel` props, and returned from `getPlantAnalyses` — all consistent
- `retryAnalysis(id)` — already in `balconyApi`, returns `AIAnalysisRead` — used correctly in `handleRetry`
- `getPlantAnalyses(slug)` — returns `AIAnalysisRead[]` — matches `initialAnalyses: AIAnalysisRead[]` prop type
