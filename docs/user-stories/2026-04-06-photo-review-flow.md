# User Story: Phone Plant Check Flow

## Goal
As the balcony owner on my phone, I want to choose an אדנית, choose a plant, upload one or more photos, get an immediate review of whether the evidence is good enough or whether I need more photos or context, and then continue to the next plant without losing any uploaded data.

## Primary Flow
1. Open the phone flow from the dashboard or a plant.
2. Choose an אדנית.
3. Choose a plant in that אדנית.
4. Take a live photo or select one from the gallery.
5. The app uploads the photo to the backend immediately and persists it.
6. The app reviews the current photo set using:
   - the plant's current status
   - previous logs and saved photos
   - latest watering state
7. If the current evidence is not enough, the app asks for:
   - an additional photo, or
   - one short verification answer
8. After the review says the check is ready, save the plant check and continue to the next plant in the same אדנית.

## Required Behaviors
- Uploaded photos must be saved in backend storage and linked to the plant and log.
- Uploaded photos must be visible immediately in the UI after upload.
- If the user leaves and returns later, saved photos must still be available for future analysis and comparison.
- The review step must not be a fake placeholder. It must return a concrete result from the backend.
- The flow must work on a narrow phone viewport without clipped text, oversized sections, or controls falling off screen.

## Acceptance Criteria
- A saved photo appears on the plant detail and in the log timeline after upload.
- A review can return one of these states:
  - `needs_more_photos`
  - `needs_context`
  - `ready`
- The user can add more photos after a `needs_more_photos` review and re-run the review.
- The user can answer one follow-up question after a `needs_context` review and re-run the review.
- The UI offers a clear "next plant" action after a successful save.
- The phone layout fits a 390px-wide screen without horizontal overflow.

## Out Of Scope For This Slice
- External provider-based vision analysis
- Final thumbnail background jobs
- Full auth/session UI
