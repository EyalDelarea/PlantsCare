import type { HealthStatus, PlantDetailRead, PlantRead } from "@/lib/types";

export interface PlantInspectionStep {
  id: string;
  title: string;
  note: string;
}

type PlantInspectionSource = Pick<PlantRead, "name_he" | "position_label" | "status"> & {
  issues?: string[];
  planter?: PlantDetailRead["planter"];
  follow_up_questions?: string[];
};

function getQuestionByStatus(status: HealthStatus | string) {
  const questionByStatus: Record<HealthStatus, string> = {
    "ללא נתונים": "זה הצילום הראשון של הצמח הזה או שכבר ראית סימן מסוים שתרצה שנתמקד בו?",
    חיוני: "האם זה צילום מעקב שגרתי או שיש אזור מסוים שתרצה שאבדוק?",
    מעקב: "האם המראה הזה חדש ביחס לצילום הקודם או שזה נראה כך כבר כמה ימים?",
    צמא: "האם הצמח מתאושש בערב או שהנפילה נשארת גם אחרי שהחום יורד?",
    "עומס חום": "האם הסימן מופיע רק בשעות הצהריים או נשאר קבוע גם בבוקר ובערב?",
    דישון: "האם היה דישון, החלפת מים, או שינוי מצע בימים האחרונים?",
    "לא ודאי": "איזה חלק בצמח נראה לך חריג במיוחד כדי שאדע על מה להתמקד?",
  };

  return questionByStatus[status as HealthStatus] ?? "האם יש פרט נוסף שכדאי לצלם או לאמת?";
}

export function getPlantInspectionSteps(plant: PlantInspectionSource): PlantInspectionStep[] {
  const firstShot =
    plant.planter?.name === "עץ פינתי"
      ? "צלם עכשיו את כל הכתר והגזע במסגרת אחת."
      : `צלם עכשיו את כל ${plant.name_he} וגם את בסיס האדנית.`;

  const detailShot =
    plant.issues && plant.issues.length > 0
      ? `אם רואים סימן של ${plant.issues[0]}, הוסף גם צילום קרוב של האזור עצמו.`
      : "אם יש אזור שנראה שונה מהרגיל, הוסף גם צילום קרוב ונקי של אותו אזור.";

  const followUp =
    plant.follow_up_questions && plant.follow_up_questions.length > 0
      ? plant.follow_up_questions[0]
      : getQuestionByStatus(plant.status);

  return [
    { id: "photo", title: "בקשת צילום", note: firstShot },
    { id: "detail", title: "צילום נוסף אם חסר", note: detailShot },
    {
      id: "question",
      title: "שאלת אימות אפשרית",
      note: followUp,
    },
  ];
}
