Source-of-Truth Loader Design
Date: 2026-04-14

Problem
The app previously invested in an "import feature" — a UI-driven flow for uploading photos and creating plants. This changed the app too much and didn't fit the real workflow. The goal now is a simpler model: a local folder on the developer's machine is the single source of truth for all plant, planter, and photo data. A seed script reads it and loads everything into the database and MinIO. The app itself does not change.

Source of Truth Structure
BalconyPhotos/                    ← root, pointed to by SOURCE_OF_TRUTH_PATH env var
  plants.json                     ← all plant metadata + watering/planting events
  אדנית 1/                        ← planter folder
    חרצית/                        ← plant folder
      7.4/                        ← date folder (day.month, year inferred as current)
        photo.jpg
      9.4/
      14.4/
    ירקה/
    כובע הנזיר/
  אדנית 2/ אדנית 3/ אדנית 4/      ← same pattern
  עץ/                             ← standalone plant (no planter wrapper)
    7.4/
    9.4/
    14.4/
Two folder patterns:

Planter folders: contain plant sub-folders, which contain date folders
Standalone plant folders: contain date folders directly
The folder structure is read-only — never modified by the app or tooling.

plants.json Schema
{
  "balcony": {
    "name": "My Balcony",
    "location": "Tel Aviv",
    "orientation": "south"
  },
  "planters": [
    {
      "folder_name": "אדנית 1",
      "order_index": 1,
      "location_description": null,
      "plants": [
        {
          "folder_name": "חרצית",
          "name_en": "Chrysanthemum",
          "name_he": "חרצית",
          "slug": "chrysanthemum-p1",
          "species": "Chrysanthemum",
          "position_index": 0,
          "position_label": "ימין",
          "planted_date": "2026-04-07",
          "watering_events": ["2026-04-07", "2026-04-09", "2026-04-14"]
        }
      ]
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
      "planted_date": null,
      "watering_events": []
    }
  ]
}
plants.json is the authority for:

Plant metadata (English/Hebrew names, slug, species, position)
Planting date per plant
Watering events per plant
The folder structure is the authority for:

Which planters and plants exist
Which photos exist and on which dates
Seed Script Architecture
backend/seed/
  seed.py        ← thin driver: calls clear_existing_data(), then loader.run()
  loader.py      ← new: reads plants.json + walks folders, populates DB + MinIO
loader.py steps (in order)
Load and parse plants.json
Walk the folder tree, associating photo paths with each plant + date
Create DB records: Balcony → Planters → Plants → CareProfiles
For standalone plants: create Plant records with planter_id = None
For each plant's date folders: upload photos to MinIO, create PhotoEntry records
Create DailyLog records (one per unique date across all plants/planters)
Create WateringEvent records from each plant's watering_events list in JSON
Folder walk rules
Planter folder detection: sub-entries are directories that themselves contain date directories (pattern D.M or DD.MM)
Standalone plant folder detection: sub-entries are date directories directly
Date folder pattern: \d{1,2}\.\d{1,2} — day and month, year resolved as current calendar year
Plant folder name (Hebrew) is used to match against plants.json entries via folder_name
Photo upload
Source: local file path under SOURCE_OF_TRUTH_PATH
Destination: MinIO (existing bucket/config, same as today)
Storage key pattern: {planter_slug}/{plant_slug}/{date}/{filename}
For standalone plants: {plant_slug}/{date}/{filename}
Source folder is never modified
Configuration
Add to .env:

SOURCE_OF_TRUTH_PATH=/Users/youruser/Desktop/BalconyPhotos
The loader reads this at runtime. No path is hardcoded in code.

What Changes
Before	After
seed.py	Hardcoded fake data	Thin driver calling loader.py
loader.py	Doesn't exist	New: reads source of truth
Import feature	UI + backend routes	Removed
App/API/DB schema	—	Unchanged
MinIO	Used for uploads	Still used, same config
plants.json	Doesn't exist	New file in BalconyPhotos root
Out of Scope
UI for managing the source of truth (future)
Ongoing/incremental upload UX (future)
Automatic re-seeding when the folder changes (future)