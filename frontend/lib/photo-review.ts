import type { PlantDetailRead } from "@/lib/types";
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
  state: "needs_more_photos" | "needs_context" | "ready";
  summary: string;
}

interface BuildPlantPhotoReviewInput {
  plant: PlantDetailRead;
  savedPhotoCount: number;
  plantLogCount: number;
  verificationAnswer?: string;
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
  verificationAnswer,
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
  if (plant.follow_up_questions[0]) {
    contextNotes.push(`שאלת אימות פתוחה: ${plant.follow_up_questions[0]}`);
  }

  const requestedPhotos: string[] = [];
  const answerProvided = verificationAnswer?.trim().length ? true : false;
  const needsCloseup =
    savedPhotoCount < 2 &&
    (plant.status === "צמא" || plant.status === "עומס חום" || Boolean(plant.issues[0]));

  if (savedPhotoCount === 1) {
    requestedPhotos.push(
      plant.planter?.name === "עץ פינתי"
        ? "הוסף גם צילום קרוב של אזור חלש או יבש בכתר."
        : "הוסף גם צילום קרוב של האזור שנראה חריג או של בסיס הצמח.",
    );
  }

  if ((plant.status === "צמא" || plant.status === "עומס חום") && savedPhotoCount < 2) {
    requestedPhotos.push("כדאי לצרף גם צילום של המצע ובסיס האדנית לפני שממשיכים.");
  }

  if (plant.issues[0] && savedPhotoCount < 2) {
    requestedPhotos.push(`כדאי צילום נוסף שמבודד את ${plant.issues[0]}.`);
  }

  const followUpQuestion =
    plant.follow_up_questions[0] &&
    (plant.status === "לא ודאי" || Boolean(plant.uncertainty)) &&
    !answerProvided
      ? plant.follow_up_questions[0]
      : null;

  if (savedPhotoCount === 0) {
    return {
      state: "needs_more_photos",
      headline: "צריך צילום ראשון כדי להתחיל",
      summary: `צלם עכשיו את ${plant.name_he} כדי שנוכל לבדוק אם צריך עוד זווית או שאפשר לסיים.`,
      requestedPhotos: [],
      contextNotes,
      followUpQuestion: null,
      readyToContinue: false,
    };
  }

  if (needsCloseup) {
    return {
      state: "needs_more_photos",
      headline: "כדאי להוסיף עוד צילום אחד",
      summary: `יש כבר חומר ראשוני עבור ${plant.name_he}, אבל עדיף עוד זווית אחת לפני שליחה.`,
      requestedPhotos,
      contextNotes,
      followUpQuestion: null,
      readyToContinue: false,
    };
  }

  if (followUpQuestion) {
    return {
      state: "needs_context",
      headline: "צריך תשובה קצרה אחת לפני שליחה",
      summary: `התמונות כבר מספיק טובות, אבל חסר פרט אחד קטן כדי לסגור את הבדיקה של ${plant.name_he}.`,
      requestedPhotos: [],
      contextNotes,
      followUpQuestion,
      readyToContinue: false,
    };
  }

  return {
    state: "ready",
    headline: "יש מספיק חומר כדי להמשיך",
    summary: `התמונות נשמרו עבור ${plant.name_he}, ואין כרגע עוד משימות לפני השליחה.`,
    requestedPhotos: [],
    contextNotes,
    followUpQuestion: null,
    readyToContinue: true,
  };
}
