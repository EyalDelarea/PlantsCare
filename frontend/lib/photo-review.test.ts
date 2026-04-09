import { buildPhotoReview, buildPlantPhotoReview } from "@/lib/photo-review";
import type { PlantDetailRead } from "@/lib/types";

function makePlant(overrides: Partial<PlantDetailRead> = {}): PlantDetailRead {
  return {
    id: 1,
    slug: "white-chrysanthemum",
    planter_id: 1,
    planter_name: "אדנית 1",
    position_index: 1,
    position_label: "ימין",
    name_en: "White Chrysanthemum",
    name_he: "חרצית לבנה",
    species: "Chrysanthemum morifolium",
    status: "מעקב",
    image: "/api/backend/photos/3/thumbnail?v=test",
    last_watered: "2026-04-06",
    ai_summary: null,
    location: "אדנית 1 · עמדה ימין",
    analysis_id: 1,
    analysis_status: "done",
    planter: {
      id: 1,
      name: "אדנית 1",
      order_index: 1,
      location_description: "מעקה שמאלי",
    },
    active: true,
    toxicity_warning: "רעילה לכלבים",
    ai_monitoring_rules: {},
    gallery: [
      {
        id: 3,
        image_url: "/api/backend/photos/3/image?v=test",
        thumbnail_url: "/api/backend/photos/3/thumbnail?v=test",
        capture_date: "2026-04-07",
        view_type: "review",
        uploaded_at: "2026-04-07T08:26:23.604710",
      },
    ],
    observations: [],
    issues: ["עומס חום"],
    recommended_action: null,
    confidence: 0.58,
    uncertainty: null,
    follow_up_questions: [],
    request_better_photo: false,
    care_profile: null,
    metrics: null,
    timeline: [],
    ...overrides,
  };
}

describe("photo review", () => {
  it("asks for plant selection when no plant is available", () => {
    const items = buildPhotoReview(null, 0);

    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe("select-plant");
    expect(items[0]?.level).toBe("important");
  });

  it("surfaces history context when the plant already has saved photos", () => {
    const items = buildPhotoReview(makePlant(), 1);

    expect(items.some((item) => item.id === "history")).toBe(true);
    expect(items.some((item) => item.id === "closeup")).toBe(true);
  });

  it("requires a first saved photo before the review can continue", () => {
    const review = buildPlantPhotoReview({
      plant: makePlant(),
      savedPhotoCount: 0,
      plantLogCount: 0,
      analysis: null,
      analysisId: null,
      analysisStatus: null,
    });

    expect(review.state).toBe("needs_more_photos");
    expect(review.readyToContinue).toBe(false);
  });

  it("marks the review ready once at least one photo is saved", () => {
    const review = buildPlantPhotoReview({
      plant: makePlant({
        status: "ללא נתונים",
        issues: [],
      }),
      savedPhotoCount: 1,
      plantLogCount: 2,
      analysis: {
        id: 23,
        status: "done",
        error_message: null,
        ai_summary: "הסקירה הושלמה מהצילום האחרון.",
        observations: [],
        issues: [],
        recommended_action: null,
        uncertainty: null,
        confidence: 0.88,
        follow_up_questions: [],
        created_at: "2026-04-09T09:30:00Z",
      },
      analysisId: 23,
      analysisStatus: "done",
    });

    expect(review.state).toBe("ready");
    expect(review.readyToContinue).toBe(true);
    expect(review.summary).toContain("הסקירה הושלמה");
  });

  it("keeps the review blocked while analysis is still running", () => {
    const review = buildPlantPhotoReview({
      plant: makePlant(),
      savedPhotoCount: 1,
      plantLogCount: 1,
      analysis: null,
      analysisId: 88,
      analysisStatus: "running",
    });

    expect(review.state).toBe("waiting_analysis");
    expect(review.readyToContinue).toBe(false);
  });

  it("requires answering one follow-up question before continue", () => {
    const review = buildPlantPhotoReview({
      plant: makePlant({
        follow_up_questions: ["האם המצע עדיין יבש?"],
      }),
      savedPhotoCount: 1,
      plantLogCount: 2,
      analysis: {
        id: 24,
        status: "done",
        error_message: null,
        ai_summary: "צריך לאשר אם המצע עוד יבש.",
        observations: [],
        issues: [],
        recommended_action: null,
        uncertainty: null,
        confidence: 0.74,
        follow_up_questions: ["האם המצע עדיין יבש?"],
        created_at: "2026-04-09T09:35:00Z",
      },
      analysisId: 24,
      analysisStatus: "done",
    });

    expect(review.state).toBe("needs_context");
    expect(review.followUpQuestion).toBe("האם המצע עדיין יבש?");
    expect(review.readyToContinue).toBe(false);
  });
});
