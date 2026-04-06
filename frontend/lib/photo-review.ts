import type { PlantDetailRead } from "@/lib/types";
import { relativeDays } from "@/lib/utils";

export interface PlantPhotoReview {
  contextNotes: string[];
  headline: string;
  readyToContinue: boolean;
  requestedPhotos: string[];
  summary: string;
}

interface BuildPlantPhotoReviewInput {
  plant: PlantDetailRead;
  savedPhotoCount: number;
  plantLogCount: number;
}

export function buildPlantPhotoReview({
  plant,
  savedPhotoCount,
  plantLogCount,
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
  if (savedPhotoCount === 1) {
    requestedPhotos.push(
      plant.planter?.name === "עץ פינתי"
        ? "הוסף גם צילום קרוב של אזור חלש או יבש בכתר."
        : "הוסף גם צילום קרוב של האזור שנראה חריג או של בסיס הצמח.",
    );
  }

  if (
    (plant.status === "צמא" || plant.status === "עומס חום") &&
    savedPhotoCount < 2
  ) {
    requestedPhotos.push("כדאי לצרף גם צילום של המצע ובסיס האדנית לפני שממשיכים.");
  }

  if (plant.issues[0] && savedPhotoCount < 3) {
    requestedPhotos.push(`כדאי צילום נוסף שמבודד את ${plant.issues[0]}.`);
  }

  const readyToContinue = requestedPhotos.length === 0;

  return {
    headline: readyToContinue ? "יש מספיק חומר כדי להמשיך" : "כדאי להוסיף עוד צילום אחד",
    summary: readyToContinue
      ? `התמונות נשמרו עבור ${plant.name_he}, ויש עכשיו מספיק חומר להשוואה ולהמשך לצמח הבא.`
      : `התמונות נשמרו עבור ${plant.name_he}, אבל לפני שממשיכים עדיף להשלים עוד זווית אחת כדי לשפר את ההמשך.`,
    requestedPhotos,
    contextNotes,
    readyToContinue,
  };
}
