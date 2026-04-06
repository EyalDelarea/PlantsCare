# Photo Review Flow

## User Story

As the balcony owner,
I want to choose an `אדנית`, choose a plant, upload one or more photos, get a concrete review of what is still missing, and continue to the next plant,
so that every inspection is saved for future comparison and no photo data is lost.

## Acceptance Criteria

1. I can open the inspection flow directly for a specific plant.
2. I can choose an `אדנית` and a plant on mobile without horizontal overflow.
3. I can add a live photo or gallery photo.
4. The uploaded image is persisted to the backend and associated with the current draft log.
5. The UI shows the saved image after upload, not only the filename.
6. The flow gives me a review based on current plant context, prior logs, and watering history.
7. I can finish the inspection and move to the next plant in the same `אדנית`.
8. After the flow completes, the uploaded image is visible again from the logs view and plant detail view.

## Current Verification

Verified on `2026-04-06` with a phone-sized browser run at `390x844`:

1. Open `/logs/new?planter=1&plant=white-chrysanthemum`
2. Upload `/tmp/balcony-test-photo.jpg`
3. Save and review
4. Confirm backend-served image appears
5. Finish and advance to the next plant
6. Confirm the uploaded image appears later in `/logs` and `/plants/white-chrysanthemum`
