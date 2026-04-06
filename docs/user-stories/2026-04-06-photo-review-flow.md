# User Story: Photo Review Flow

## Story
As the balcony owner, I want to move plant by plant through the balcony, save real photos to the backend, get a contextual review about whether another angle is needed, and then continue to the next plant without losing data.

## Happy Path
1. Open the new check flow.
2. Choose an `אדנית`.
3. Choose a specific plant inside that `אדנית`.
4. Capture one or more photos from the phone or pick them from the gallery.
5. See a contextual review based on current plant status, previous images, and watering context.
6. Add another photo if the review suggests more coverage.
7. Save the check.
8. Persist the log, the watering event if marked, and all uploaded photos.
9. Show the saved images back in the UI.
10. Continue directly to the next plant.

## Acceptance Criteria
- Every selected photo is uploaded to backend storage and represented by a `photo_entries` row.
- Saved photos appear in the success state immediately after save.
- The plant detail page and logs page can render the newly saved image URLs.
- The review step can suggest another photo when the plant context indicates it would help.
- The flow remains usable on a phone-width viewport without clipped actions or oversized spacing.
