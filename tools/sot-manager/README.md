# Source-of-Truth Manager

Small local Flask app for managing the `BalconyPhotos` source of truth without touching the main app.

## What it does

- Creates a full zip backup of the source-of-truth folder when a session starts
- Uses `BalconyPhotos/.staging/` as a safe holding area for uploaded photos
- Lets you assign staged photos to existing plants before copying them into `{planter}/{plant}/{date}/`
- Adds new plant folders and appends matching entries to `plants.json`
- Logs watering events directly to `plants.json` so they survive a database reseed

## Watering events

Since the seed script (`backend/seed/loader.py`) wipes and rebuilds the database from `plants.json` on every run, watering events recorded only in the database are lost after a reseed. The correct way to record a watering is through the **Log Watering** panel in this tool — it appends the date to each selected plant's `watering_events` array in `plants.json` and atomically rewrites the file.

Flow:
1. Open the tool at [http://localhost:5001](http://localhost:5001)
2. Pick a date in the **Log Watering** panel
3. Check the plants that were watered
4. Click **Log Watering**
5. Reseed when ready: `docker compose exec -T backend python -m seed.seed`

## Setup

1. Add this to the repo root `.env`:

   ```env
   SOURCE_OF_TRUTH_PATH=/absolute/path/to/BalconyPhotos
   ```

2. Install dependencies:

   ```bash
   cd tools/sot-manager
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

3. Run the tool:

   ```bash
   python app.py
   ```

4. Open [http://localhost:5001](http://localhost:5001).

## Notes

- `plants.json` must already exist under `SOURCE_OF_TRUTH_PATH`
- Backups are written next to the source root as `<SOURCE_ROOT_NAME>_backups/backup_YYYYMMDD_HHMMSS.zip`
- Duplicate target filenames are preserved by adding a numeric suffix instead of overwriting
- Clicking **Cancel and Clear Staging** only clears `.staging/`; it never touches real plant/date folders
