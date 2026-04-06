import type { PlantDetailRead } from "@/lib/types";
import { relativeDays } from "@/lib/utils";

export interface PhotoReviewItem {
  id: string;
  title: string;
  note: string;
  level: "ready" | "suggested" | "important";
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

  const items: PhotoReviewItem[] = [];

  if (selectedPhotoCount === 0) {
    items.push({
      id: "need-first-photo",
      title: "חסר צילום ראשון",
      note: "צלם קודם מבט רחב על כל הצמח כדי שנוכל לקשור את הבדיקה לצמח הנכון.",
      level: "important",
    });
    return items;
  }

  items.push({
    id: "primary-photo",
    title: "יש צילום עדכני לבדיקה",
    note:
      selectedPhotoCount === 1
        ? "הצילום הראשי נקלט. אם יש אזור חריג, כדאי להוסיף גם תקריב."
        : `יש כרגע ${selectedPhotoCount} תמונות חדשות בבדיקה הזו.`,
    level: "ready",
  });

  if (plant.gallery.length > 0) {
    items.push({
      id: "history",
      title: "יש היסטוריית תמונות להשוואה",
      note: `לצמח כבר יש ${plant.gallery.length} תמונות קודמות. כדאי לשמור זווית דומה כדי להשוות שינוי לאורך זמן.`,
      level: "suggested",
    });
  }

  if (plant.last_watered && (plant.status === "צמא" || plant.status === "עומס חום")) {
    items.push({
      id: "watering-context",
      title: "כדאי לצלם גם את בסיס האדנית",
      note: `ההשקיה האחרונה הייתה ${relativeDays(plant.last_watered)} והסטטוס הוא ${plant.status}, אז עדיף להוסיף צילום של בסיס הצמח והמצע.`,
      level: "important",
    });
  }

  if (plant.issues.length > 0 && selectedPhotoCount < 2) {
    items.push({
      id: "issue-closeup",
      title: "מומלץ להוסיף תקריב",
      note: `בגלל ההקשר הנוכחי (${plant.issues[0]}), עדיף לצרף גם צילום קרוב של האזור החריג לפני שממשיכים.`,
      level: "suggested",
    });
  }

  if (plant.follow_up_questions.length > 0) {
    items.push({
      id: "follow-up",
      title: "צפויה שאלת אימות",
      note: plant.follow_up_questions[0],
      level: "suggested",
    });
  }

  return items;
}
