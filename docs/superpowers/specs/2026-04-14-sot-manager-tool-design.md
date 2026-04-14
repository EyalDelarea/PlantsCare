# Source-of-Truth Manager Tool Design

**Date:** 2026-04-14

## Problem

Adding new photos or plants to the `BalconyPhotos` source of truth is currently a manual process: download a zip from Google Photos, extract it, create date sub-folders, and sort each photo by hand. This is error-prone and slow. A lightweight local tool should handle this, with guardrails to prevent accidental data corruption.

This is a side-project data-gathering tool. It will eventually be retired when the main app gets a proper UX for this workflow.

## What It Is

A small Flask app (`tools/sot-manager/`) that runs at `localhost:5001`. It reads and writes directly to `BalconyPhotos/`. It has no database — the folder and `plants.json` are its only state.

## Structure

```
tools/sot-manager/
  app.py            ← Flask app
  templates/
    index.html      ← single page, all flows
  requirements.txt
  README.md
```

Reads `SOURCE_OF_TRUTH_PATH` from the same `.env` as the main app.

## Two Flows

### Flow A — Add Photos (new observation day)

1. User drops a batch of photos downloaded from Google Photos
2. Tool reads the date from each filename (`20260407_103232.jpg` → `7.4`)
3. Shows photo thumbnails in a grid, each with a dropdown to assign to a plant
4. User assigns all photos, clicks **Confirm**
5. Files are copied from staging to `{planter}/{plant}/{date}/` in the source of truth

### Flow B — Add Plant

1. User fills a form: Hebrew name, English name, slug, species, position label, position index, planter (dropdown of existing planters, or "standalone")
2. Optionally sets planting date
3. Tool creates the folder and appends the entry to `plants.json`

## Backup + Guardrails

### Backup on session start

Every time the tool starts (or the user clicks **New Session**), it zips the entire `BalconyPhotos/` folder and saves it to a `BalconyPhotos_backups/` folder adjacent to it:

```
BalconyPhotos_backups/
  backup_20260414_153000.zip
  backup_20260414_160000.zip
  ...
```

Backups accumulate with no auto-cleanup (acceptable for now).

### Staging

Uploaded photos land in `BalconyPhotos/staging/` first. Nothing is written to the real folder structure until the user clicks **Confirm**.

Clicking **Cancel** clears `staging/` with no changes to the source of truth.

### Rules

- The tool never moves or deletes files from the source of truth — only adds
- Staging is always cleared on session start (after backup)
- `plants.json` is written atomically (write to temp file, then rename)

## Out of Scope

- Auto-detection of which plant a photo belongs to (future, AI-assisted)
- Editing or deleting existing records (future)
- Running as a background service (future)
- Integration with the main balcony app (future — when the app gets a real UX for this)
