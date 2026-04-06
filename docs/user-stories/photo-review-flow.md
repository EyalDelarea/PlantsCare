# Photo Review Flow

## User Story

As the balcony owner,
I want to choose an `אדנית`, choose a plant, upload a photo that is saved immediately, get a concrete review of what is still missing, and continue to the next plant,
so that every inspection is saved for future comparison and no photo data is lost.

## Acceptance Criteria

1. I can open the inspection flow directly for a specific plant.
2. I can choose an `אדנית` and a plant on mobile without horizontal overflow.
3. I can add a live photo or gallery photo.
4. The uploaded image is persisted to the backend and associated with the current draft log right away.
5. The UI shows the saved image after upload, not only the filename.
6. The flow gives me a review immediately after upload based on current plant context, prior logs, and watering history.
7. The review can ask for one more angle or one short answer, but if everything is clear there are no more required tasks before send.
8. I can finish the inspection and move to the next plant in the same `אדנית`.
9. After the flow completes, the uploaded image is visible again from the logs view and plant detail view.

## Current Verification

Verified on `2026-04-06` with a phone-sized browser run at `390x844`:

1. Open `/logs/new?planter=1&plant=white-chrysanthemum`
2. Upload `/tmp/balcony-test-photo.jpg`
3. Confirm the review asks for another angle immediately
4. Upload `/tmp/balcony-test-photo-2.jpg`
5. Confirm the review now asks one short question
6. Answer the question and send
7. Confirm the flow advances to the next plant in the same `אדנית`
8. Confirm the uploaded image appears later in `/logs` and `/plants/white-chrysanthemum`
9. Open `/logs/new?planter=1&plant=spider-plant-1`
10. Upload one photo and confirm send is enabled immediately with no extra required task
