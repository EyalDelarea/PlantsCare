import type { AIAnalysisRead, PlantDetailRead } from "@/lib/types";
import { relativeDays } from "@/lib/utils";

export interface PhotoReviewItem {
  id: string;
  title: string;
  note: string;
  level: "ready" | "suggested" | "important";
}

export interface PlantPhotoReview {
  followUpQuestion: string | null;
  contextNotes: string[];
  headline: string;
  readyToContinue: boolean;
  requestedPhotos: string[];
  state:
    | "needs_more_photos"
    | "needs_context"
    | "waiting_analysis"
    | "analysis_error"
    | "ready";
  summary: string;
}

interface BuildPlantPhotoReviewInput {
  plant: PlantDetailRead;
  savedPhotoCount: number;
  plantLogCount: number;
  analysis: AIAnalysisRead | null;
  analysisId: number | null;
  analysisStatus: string | null;
}

function extractFollowUpQuestion(
  analysis: AIAnalysisRead | null,
  plant: PlantDetailRead,
): string | null {
  if (analysis) {
    for (const item of analysis.follow_up_questions) {
      if (typeof item === "string" && item.trim()) {
        return item;
      }
      if (
        item &&
        typeof item === "object" &&
        "question" in item &&
        typeof item.question === "string" &&
        item.question.trim()
      ) {
        return item.question;
      }
    }
  }

  return plant.follow_up_questions[0] ?? null;
}

export function buildPhotoReview(
  plant: PlantDetailRead | null,
  selectedPhotoCount: number,
): PhotoReviewItem[] {
  if (!plant) {
    return [
      {
        id: "select-plant",
        title: "בחר צמח כדי להתחיל",
        note: "ברגע שתיבחר אדנית וצמח נוכל לבדוק מה חסר לצילום הנוכחי.",
        level: "important",
      },
    ];
  }

  const items: PhotoReviewItem[] = [
    {
      id: "base-photo",
      title:
        selectedPhotoCount > 0 ? "יש צילום עדכני לבדיקה" : "חסר צילום ראשון",
      note:
        selectedPhotoCount > 0
          ? `נבחרו כרגע ${selectedPhotoCount} תמונות חדשות עבור ${plant.name_he}.`
          : `צלם קודם את ${plant.name_he} במבט רחב כדי שנוכל לקשור את הבדיקה לצמח הנכון.`,
      level: selectedPhotoCount > 0 ? "ready" : "important",
    },
  ];

  if (selectedPhotoCount === 0) {
    return items;
  }

  if (plant.gallery.length > 0) {
    items.push({
      id: "history",
      title: "יש היסטוריית תמונות להשוואה",
      note: `כבר קיימות ${plant.gallery.length} תמונות קודמות לצמח הזה. עדיף לשמור זווית דומה להשוואה עתידית.`,
      level: "suggested",
    });
  }

  if (plant.last_watered && (plant.status === "צמא" || plant.status === "עומס חום")) {
    items.push({
      id: "watering-context",
      title: "כדאי להוסיף צילום של המצע",
      note: `ההשקיה האחרונה הייתה ${relativeDays(plant.last_watered)} והסטטוס הוא ${plant.status}, לכן רצוי להוסיף גם צילום של בסיס הצמח והמצע.`,
      level: "important",
    });
  }

  if (plant.issues[0] && selectedPhotoCount < 2) {
    items.push({
      id: "closeup",
      title: "מומלץ להוסיף תקריב",
      note: `כרגע הסימן המרכזי הוא ${plant.issues[0]}, אז תקריב אחד נוסף יחזק את ההמשך.`,
      level: "suggested",
    });
  }

  if (plant.follow_up_questions[0]) {
    items.push({
      id: "follow-up",
      title: "שאלת אימות פתוחה",
      note: plant.follow_up_questions[0],
      level: "suggested",
    });
  }

  return items;
}

export function buildPlantPhotoReview({
  plant,
  savedPhotoCount,
  plantLogCount,
  analysis,
  analysisId,
  analysisStatus,
}: BuildPlantPhotoReviewInput): PlantPhotoReview {
  const contextNotes = [
    plant.last_watered
      ? `השקיה אחרונה: ${relativeDays(plant.last_watered)}`
      : "אין רישום השקיה אחרון זמין כרגע.",
    plantLogCount > 0
      ? `יש כבר ${plantLogCount} יומנים לצמח הזה להשוואה עתידית.`
      : "זה נראה כמו תיעוד ראשון לצמח הזה.",
  ];

  if (plant.issues[0]) {
    contextNotes.push(`סימן הדגל כרגע: ${plant.issues[0]}.`);
  }

  const followUpQuestion = extractFollowUpQuestion(analysis, plant);
  if (followUpQuestion) {
    contextNotes.push(`שאלת אימות פתוחה: ${followUpQuestion}`);
  }

  if (savedPhotoCount === 0) {
    return {
      state: "needs_more_photos",
      headline: "צריך צילום ראשון כדי להתחיל",
      summary: `צלם עכשיו את ${plant.name_he} כדי שנוכל לשמור תיעוד ראשון ולהציג סקירה ראשונית.`,
      requestedPhotos: [],
      contextNotes,
      followUpQuestion: null,
      readyToContinue: false,
    };
  }

  const effectiveStatus = analysis?.status ?? analysisStatus ?? null;
  if (effectiveStatus === "pending" || effectiveStatus === "running") {
    contextNotes.push(
      "הצילום נשמר והניתוח של הצילום האחרון רץ עכשיו ברקע. התוצאה תופיע כאן ברגע שתהיה מוכנה.",
    );
    return {
      state: "waiting_analysis",
      headline: "הסקירה המיידית בתהליך",
      summary:
        "הצילום כבר עלה ונקשר לצמח. אפשר להמשיך לעדכן הערות בזמן שהניתוח מסתיים, ואז לשלוח.",
      requestedPhotos: [],
      contextNotes,
      followUpQuestion: null,
      readyToContinue: false,
    };
  }

  if (effectiveStatus === "error") {
    return {
      state: "analysis_error",
      headline: "הסקירה המיידית נכשלה",
      summary:
        analysis?.error_message ??
        "לא הצלחנו להשלים את ניתוח התמונה כרגע. נסה לצלם שוב בעוד רגע.",
      requestedPhotos: [],
      contextNotes,
      followUpQuestion: null,
      readyToContinue: false,
    };
  }

  const observationNotes = (analysis?.observations ?? [])
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .slice(0, 2);
  for (const observation of observationNotes) {
    contextNotes.push(`תצפית מהבדיקה: ${observation}`);
  }

  const issueNotes = (analysis?.issues ?? [])
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .slice(0, 2);
  for (const issue of issueNotes) {
    contextNotes.push(`נקודה למעקב: ${issue}`);
  }

  if (analysis?.recommended_action) {
    contextNotes.push(`המלצת המשך: ${analysis.recommended_action}`);
  }

  if (analysis?.confidence != null) {
    contextNotes.push(`רמת ודאות משוערת: ${Math.round(analysis.confidence * 100)}%.`);
  }

  if (!effectiveStatus && analysisId) {
    contextNotes.push("הניתוח נשמר ומעודכן דרך מזהה הסקירה של הצילום האחרון.");
  }

  if (followUpQuestion) {
    return {
      state: "needs_context",
      headline: "צריך מענה קצר לפני שליחה",
      summary:
        analysis?.ai_summary ??
        plant.ai_summary ??
        `כדי לדייק את הסקירה של ${plant.name_he}, צריך להשיב קודם על שאלה אחת קצרה.`,
      requestedPhotos: [],
      contextNotes,
      followUpQuestion,
      readyToContinue: false,
    };
  }

  const hasKnownIssue = Boolean(plant.issues[0]);
  const reviewSummary =
    analysis?.ai_summary ??
    plant.ai_summary ??
    (plant.status === "ללא נתונים"
      ? `זו בדיקה ראשונה של ${plant.name_he}. התמונה נשמרה וכרגע אפשר להמשיך גם עם צילום אחד בלבד.`
      : hasKnownIssue
        ? `בתמונה של ${plant.name_he} עדיין שווה לעקוב אחרי ${plant.issues[0]}, אבל אין צורך לחייב עכשיו עוד צילום לפני השליחה.`
        : `התמונה של ${plant.name_he} נשמרה ונראית מספיקה לבדיקה הראשונית כרגע.`);

  return {
    state: "ready",
    headline: "סקירה ראשונית מוכנה",
    summary: reviewSummary,
    requestedPhotos: [],
    contextNotes,
    followUpQuestion: null,
    readyToContinue: true,
  };
}
