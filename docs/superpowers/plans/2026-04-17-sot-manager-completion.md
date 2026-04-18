# SOT Manager Completion Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the source-of-truth manager tool so it works correctly alongside the now-merged loader (PR #109), adds watering event support, and ships with automated tests.

**Architecture:** The tool is a standalone Flask app at `tools/sot-manager/` that directly reads/writes the `BalconyPhotos/` folder and `plants.json`. It has no database. The main app's seed script (`backend/seed/loader.py`) reads the same folder — so anything the sot-manager writes must be valid for the loader to consume. The two tools share only the filesystem; they don't call each other.

**Tech Stack:** Python 3.12, Flask 3, python-dotenv, pytest (tests only), no frontend framework.

---

## Background: What's Already Built

The following is **already implemented** in the worktree — do not re-implement:
- Session start → backup zip + clear staging
- Photo upload (single + zip) → staging
- Assign staged photos to plants → confirm copies to `{planter}/{plant}/{date}/`
- Cancel → clear staging
- Add plant → creates folder + appends to `plants.json`

---

## Task 1: Rebase onto main

**Files:** none (git operation only)

The branch predates the merged loader PR (#109). Rebasing picks up the migration chain fix, CI fixture, and `python-multipart` upgrade.

- [ ] **Step 1: Rebase**

```bash
cd /Users/youruser/Desktop/code/balcony/.worktrees/sot-manager-tool
git fetch origin
git rebase origin/main
```

Expected: clean rebase, no conflicts (the branch only touched `tools/sot-manager/` and `.env.example`, main touched backend/frontend/CI).

- [ ] **Step 2: Verify CI still passes locally**

```bash
python3 -m py_compile tools/sot-manager/app.py
echo "syntax OK"
```

- [ ] **Step 3: Push**

```bash
git push --force-with-lease
```

---

## Task 2: Fix staging directory conflict with the loader

**Files:**
- Modify: `tools/sot-manager/app.py`
- Modify: `tools/sot-manager/README.md`

**Why this matters:** `app.py` creates `BalconyPhotos/staging/` on every session start. The loader's `_discover_photos` calls `_visible_children(root)` which lists all non-dotfile directories. Any directory not declared in `plants.json` as a planter or standalone plant raises `SourceOfTruthError("Unexpected root folders: staging")`. So running the sot-manager and then re-seeding will always fail.

**Fix:** Rename `staging` → `.staging`. The loader already skips dotfiles via `_visible_children` (which filters `child.name.startswith(".")`).

- [ ] **Step 1: Write the failing test**

Create `tools/sot-manager/tests/test_staging_hidden.py`:

```python
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).parents[1]))

from app import get_staging_root, clear_staging
import tempfile, json


def _make_source_root(tmp: Path) -> Path:
    root = tmp / "BalconyPhotos"
    root.mkdir()
    (root / "plants.json").write_text(
        json.dumps({
            "balcony": {"name": "Test", "location": "x", "orientation": "south"},
            "planters": [],
            "standalone_plants": [],
        }),
        encoding="utf-8",
    )
    return root


def test_staging_is_hidden_from_loader():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        staging = get_staging_root(root)
        assert staging.name.startswith("."), (
            f"staging dir '{staging.name}' must start with '.' so the loader ignores it"
        )
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd tools/sot-manager
python3 -m pytest tests/test_staging_hidden.py -v
```

Expected: FAIL — `AssertionError: staging dir 'staging' must start with '.'`

- [ ] **Step 3: Rename staging to `.staging` in app.py**

In `tools/sot-manager/app.py`, change `get_staging_root`:

```python
def get_staging_root(source_root: Path) -> Path:
    return source_root / ".staging"
```

No other changes needed — `get_manifest_path` calls `get_staging_root`, and `send_from_directory` uses it too, so the rename propagates automatically.

- [ ] **Step 4: Run the test to verify it passes**

```bash
python3 -m pytest tests/test_staging_hidden.py -v
```

Expected: PASS

- [ ] **Step 5: Update README**

In `tools/sot-manager/README.md`, replace every mention of `staging/` with `.staging/`:

```markdown
- Uses `BalconyPhotos/.staging/` as a safe holding area for uploaded photos
- Lets you assign staged photos to existing plants before copying them into `{planter}/{plant}/{date}/`
```

And in the Notes section:
```markdown
- Clicking **Cancel and Clear Staging** only clears `.staging/`; it never touches real plant/date folders
```

- [ ] **Step 6: Commit**

```bash
git add tools/sot-manager/app.py tools/sot-manager/README.md tools/sot-manager/tests/test_staging_hidden.py
git commit -m "fix: rename staging to .staging so loader does not reject it as unexpected root folder"
```

---

## Task 3: Add watering event flow

**Files:**
- Modify: `tools/sot-manager/app.py`
- Modify: `tools/sot-manager/templates/index.html`
- Create: `tools/sot-manager/tests/test_watering.py`

**Why this matters:** Since PR #109 merged, `plants.json` is the authoritative source for watering events. Events added through the main app's UI survive only until the next `seed.seed` run. The only durable way to record watering is in `plants.json` — and currently the sot-manager has no UI for it.

**Flow:** A form below "Add Plant" with a date picker and multi-select (or checkboxes) for plants. On submit, the backend appends the date to each selected plant's `watering_events` array (deduplicating) and atomically writes `plants.json`.

- [ ] **Step 1: Write the failing test**

Create `tools/sot-manager/tests/test_watering.py`:

```python
from pathlib import Path
import sys, json, tempfile
sys.path.insert(0, str(Path(__file__).parents[1]))

from app import add_watering_event_to_payload


def _payload_with_plants() -> dict:
    return {
        "balcony": {"name": "Test", "location": "x", "orientation": "south"},
        "planters": [
            {
                "folder_name": "אדנית 1",
                "order_index": 1,
                "location_description": None,
                "plants": [
                    {
                        "folder_name": "חרצית",
                        "name_en": "Chrysanthemum",
                        "name_he": "חרצית",
                        "slug": "chrysanthemum-p1",
                        "species": "Chrysanthemum morifolium",
                        "position_index": 0,
                        "position_label": "ימין",
                        "planted_date": None,
                        "watering_events": ["2026-04-04"],
                    }
                ],
            }
        ],
        "standalone_plants": [
            {
                "folder_name": "עץ",
                "name_en": "Tree",
                "name_he": "עץ",
                "slug": "tree",
                "species": "Olea europaea",
                "position_index": 0,
                "position_label": "מרכז",
                "planted_date": None,
                "watering_events": [],
            }
        ],
    }


def test_adds_watering_event_to_planter_plant():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["chrysanthemum-p1"], iso_date="2026-04-17")
    events = payload["planters"][0]["plants"][0]["watering_events"]
    assert "2026-04-17" in events


def test_adds_watering_event_to_standalone_plant():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["tree"], iso_date="2026-04-17")
    events = payload["standalone_plants"][0]["watering_events"]
    assert "2026-04-17" in events


def test_deduplicates_existing_event():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["chrysanthemum-p1"], iso_date="2026-04-04")
    events = payload["planters"][0]["plants"][0]["watering_events"]
    assert events.count("2026-04-04") == 1


def test_adds_to_multiple_plants():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["chrysanthemum-p1", "tree"], iso_date="2026-04-17")
    assert "2026-04-17" in payload["planters"][0]["plants"][0]["watering_events"]
    assert "2026-04-17" in payload["standalone_plants"][0]["watering_events"]


def test_unknown_slug_is_silently_skipped():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["does-not-exist"], iso_date="2026-04-17")
    # no error raised, nothing changed
    assert payload["planters"][0]["plants"][0]["watering_events"] == ["2026-04-04"]
```

- [ ] **Step 2: Run to verify it fails**

```bash
cd tools/sot-manager
python3 -m pytest tests/test_watering.py -v
```

Expected: FAIL — `ImportError: cannot import name 'add_watering_event_to_payload'`

- [ ] **Step 3: Implement `add_watering_event_to_payload` in app.py**

Add this function after `slug_exists` (around line 437):

```python
def add_watering_event_to_payload(payload: dict[str, Any], *, slugs: list[str], iso_date: str) -> None:
    slug_set = set(slugs)
    all_plants = [
        plant
        for planter in payload.get("planters", [])
        for plant in planter.get("plants", [])
    ] + payload.get("standalone_plants", [])

    for plant in all_plants:
        if plant.get("slug") not in slug_set:
            continue
        events: list[str] = plant.setdefault("watering_events", [])
        if iso_date not in events:
            events.append(iso_date)
            events.sort()
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
python3 -m pytest tests/test_watering.py -v
```

Expected: 5 passed

- [ ] **Step 5: Add the route in app.py**

Add after the `add_plant` route (around line 733):

```python
@app.post("/watering")
def add_watering():
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))

    try:
        payload = load_plants_payload(source_root)
    except json.JSONDecodeError as exc:
        flash(f"plants.json is invalid JSON: {exc}", "error")
        return redirect(url_for("index"))

    iso_date = request.form.get("watering_date", "").strip()
    selected_slugs = request.form.getlist("watering_slugs")

    if not iso_date:
        flash("Choose a date before logging watering.", "error")
        return redirect(url_for("index"))

    try:
        date.fromisoformat(iso_date)
    except ValueError:
        flash("Watering date must use YYYY-MM-DD format.", "error")
        return redirect(url_for("index"))

    if not selected_slugs:
        flash("Select at least one plant.", "error")
        return redirect(url_for("index"))

    options_by_slug = {option.slug for option in build_plant_options(payload)}
    invalid = [s for s in selected_slugs if s not in options_by_slug]
    if invalid:
        flash(f"Unknown plant slug(s): {', '.join(invalid)}", "error")
        return redirect(url_for("index"))

    add_watering_event_to_payload(payload, slugs=selected_slugs, iso_date=iso_date)
    atomic_write_json(get_plants_json_path(source_root), payload)
    flash(f"Logged watering on {iso_date} for {len(selected_slugs)} plant(s).", "success")
    return redirect(url_for("index"))
```

- [ ] **Step 6: Add the watering form to index.html**

In `templates/index.html`, add a new panel after the "Add Plant" panel (inside the `{% else %}` block, after the closing `</div>` of the Add Plant panel, before `</section>`):

```html
          <div class="panel stack">
            <div class="section-title">
              <div>
                <h2>Log Watering</h2>
                <p>Append a watering date to one or more plants in <code>plants.json</code>.</p>
              </div>
            </div>

            <form method="post" action="{{ url_for('add_watering') }}" class="stack">
              <label class="field">
                Date watered
                <input type="date" name="watering_date" required />
              </label>

              <label class="field">
                Plants
                <div class="field-grid" style="gap:8px; margin-top:4px;">
                  {% for option in plant_options %}
                    <label style="display:flex;gap:10px;align-items:center;font-size:0.93rem;">
                      <input type="checkbox" name="watering_slugs" value="{{ option.slug }}" />
                      {{ option.label }}
                    </label>
                  {% endfor %}
                </div>
              </label>

              <div class="button-row">
                <button type="submit">Log Watering</button>
              </div>
            </form>
          </div>
```

Also update the `actions-grid` in the template to span 3 columns when there are 3 panels. Find this line:

```html
      <section class="actions-grid">
```

And change the surrounding grid CSS from `grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr)` to accommodate a third column by replacing the inline actions-grid CSS rule in the `<style>` block:

```css
      .actions-grid {
        grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) minmax(0, 1fr);
        margin-top: 20px;
        align-items: start;
      }
```

And in the media query, `.actions-grid` is already set to `grid-template-columns: 1fr` so mobile still works.

- [ ] **Step 7: Commit**

```bash
git add tools/sot-manager/app.py tools/sot-manager/templates/index.html tools/sot-manager/tests/test_watering.py
git commit -m "feat: add watering event logging to sot-manager

plants.json is now authoritative for watering events since the loader
wipes and reloads on each seed run. This form appends a date to selected
plants' watering_events arrays and atomically writes plants.json."
```

---

## Task 4: Add core unit tests

**Files:**
- Create: `tools/sot-manager/tests/__init__.py`
- Create: `tools/sot-manager/tests/test_core.py`

These cover backup creation, staging, confirm-copy, and add-plant — the flows that were only manually smoke-tested.

- [ ] **Step 1: Create tests/__init__.py**

```bash
touch tools/sot-manager/tests/__init__.py
```

- [ ] **Step 2: Write the tests**

Create `tools/sot-manager/tests/test_core.py`:

```python
from pathlib import Path
import json, sys, tempfile
sys.path.insert(0, str(Path(__file__).parents[1]))

from app import (
    backup_source_of_truth,
    clear_staging,
    get_staging_root,
    infer_date_from_filename,
    stage_stream,
    append_staged_item,
    build_plant_options,
    slug_exists,
    validate_slug,
)
import io


def _make_source_root(tmp: Path, planters=None, standalone=None) -> Path:
    root = tmp / "BalconyPhotos"
    root.mkdir()
    payload = {
        "balcony": {"name": "Test", "location": "x", "orientation": "south"},
        "planters": planters or [],
        "standalone_plants": standalone or [],
    }
    (root / "plants.json").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    return root


# --- backup ---

def test_backup_creates_zip():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        archive = backup_source_of_truth(root)
        assert archive.suffix == ".zip"
        assert archive.exists()


def test_backup_contains_plants_json():
    import zipfile
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        archive = backup_source_of_truth(root)
        with zipfile.ZipFile(archive) as zf:
            names = zf.namelist()
        assert any("plants.json" in name for name in names)


# --- staging ---

def test_clear_staging_creates_hidden_dir():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        staging = get_staging_root(root)
        assert staging.exists()
        assert staging.name.startswith(".")


def test_stage_stream_writes_file():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        data = b"fake image bytes"
        item = stage_stream(root, io.BytesIO(data), "20260417_120000.jpg")
        staged_path = get_staging_root(root) / item["staged_name"]
        assert staged_path.exists()
        assert staged_path.read_bytes() == data


def test_stage_stream_infers_date():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        item = stage_stream(root, io.BytesIO(b"x"), "20260417_120000.jpg")
        assert item["inferred_date"] == "17.4"


def test_stage_stream_no_date_sets_parse_error():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        item = stage_stream(root, io.BytesIO(b"x"), "no_date_here.jpg")
        assert item["parse_error"] is not None
        assert item["inferred_date"] is None


# --- date inference ---

def test_infer_date_standard_google_photos():
    assert infer_date_from_filename("20260407_103232.jpg") == "7.4"


def test_infer_date_not_found():
    assert infer_date_from_filename("random_file.jpg") is None


def test_infer_date_invalid_calendar():
    assert infer_date_from_filename("20261399_000000.jpg") is None


# --- slug validation ---

def test_validate_slug_valid():
    assert validate_slug("chrysanthemum-p1") is True


def test_validate_slug_uppercase_rejected():
    assert validate_slug("Chrysanthemum") is False


def test_validate_slug_spaces_rejected():
    assert validate_slug("white chrysanthemum") is False


# --- plant options ---

def test_build_plant_options_planter_plant():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(
            Path(tmp),
            planters=[{
                "folder_name": "אדנית 1",
                "order_index": 1,
                "location_description": None,
                "plants": [{
                    "folder_name": "חרצית",
                    "name_en": "Chrysanthemum",
                    "name_he": "חרצית",
                    "slug": "chrysanthemum-p1",
                    "species": "Chrysanthemum morifolium",
                    "position_index": 0,
                    "position_label": "ימין",
                    "planted_date": None,
                    "watering_events": [],
                }],
            }],
        )
        import json as _json
        payload = _json.loads((root / "plants.json").read_text())
        options = build_plant_options(payload)
        assert len(options) == 1
        assert options[0].slug == "chrysanthemum-p1"
        assert options[0].planter_folder == "אדנית 1"


def test_slug_exists_true():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(
            Path(tmp),
            standalone=[{
                "folder_name": "עץ",
                "name_en": "Tree",
                "name_he": "עץ",
                "slug": "tree",
                "species": "Olea europaea",
                "position_index": 0,
                "position_label": "מרכז",
                "planted_date": None,
                "watering_events": [],
            }],
        )
        import json as _json
        payload = _json.loads((root / "plants.json").read_text())
        assert slug_exists(payload, "tree") is True
        assert slug_exists(payload, "does-not-exist") is False
```

- [ ] **Step 3: Run all tests**

```bash
cd tools/sot-manager
python3 -m pytest tests/ -v
```

Expected: all tests pass (staging hidden test + watering tests + core tests)

- [ ] **Step 4: Commit**

```bash
git add tools/sot-manager/tests/
git commit -m "test: add unit tests for sot-manager core flows"
```

---

## Task 5: Push and verify PR

- [ ] **Step 1: Push**

```bash
git push
```

- [ ] **Step 2: Mark PR as ready for review**

```bash
gh pr ready 110
```

- [ ] **Step 3: Wait for CI**

```bash
gh pr checks 110 --watch
```

Expected: all checks green.

- [ ] **Step 4: Confirm the staging fix works end-to-end**

Start the sot-manager, then immediately try a seed — it should succeed:

```bash
# In one terminal: start sot-manager (triggers session init → creates .staging/)
cd tools/sot-manager && python3 app.py &

# In another terminal: reseed
docker compose exec backend python -m seed.seed
```

Expected: seed completes without "Unexpected root folders" error.
