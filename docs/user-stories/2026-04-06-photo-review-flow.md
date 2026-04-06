# User Story: Photo Review Flow

## Story
As the balcony owner, I want to move plant by plant through the balcony, save real photos to the backend immediately, get an instant review about whether another angle or one short answer is needed, and then continue to the next plant without losing data.

## Happy Path
1. Open the new check flow.
2. Choose an `אדנית`.
3. Choose a specific plant inside that `אדנית`.
4. Capture a photo from the phone or pick one from the gallery.
5. The image uploads to backend storage right away and appears back in the UI.
6. See an immediate contextual review based on current plant status, previous images, and watering context.
7. If the review asks for another angle, capture it and let it upload right away.
8. If the review asks a short question, answer it inline.
9. If the review is satisfied, tap send without any extra required tasks.
10. Persist the log, the watering event if marked, and all uploaded photos.
11. Continue directly to the next plant.

## Acceptance Criteria
- Every selected photo is uploaded to backend storage and represented by a `photo_entries` row.
- Saved photos appear in the flow immediately after upload, not only after final send.
- The plant detail page and logs page can render the newly saved image URLs.
- The review step runs immediately after upload and can suggest another photo or a short answer when the plant context indicates it would help.
- If the review is satisfied, the user only needs to hit send.
- The flow remains usable on a phone-width viewport without clipped actions or oversized spacing.
