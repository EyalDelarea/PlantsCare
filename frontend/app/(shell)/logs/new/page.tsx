import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PhotoCaptureActions } from "@/components/ui/photo-capture-actions";
import {
  cornerTreeTarget,
  getPlantById,
  getPlantInspectionSteps,
  getPlanterById,
  planters,
} from "@/lib/mock-data";

export default function NewLogPage({
  searchParams,
}: {
  searchParams?: { plant?: string; planter?: string };
}) {
  const selectedPlanter = searchParams?.planter ? getPlanterById(searchParams.planter) : null;
  const selectedPlant = searchParams?.plant ? getPlantById(searchParams.plant) : null;
  const selectedTargetLabel = selectedPlanter?.title
    ?? (selectedPlant?.planterId === "tree" ? cornerTreeTarget.title : "לא נבחר עדיין");
  const selectedAreaLabel = selectedPlanter?.location
    ?? (selectedPlant?.planterId === "tree" ? cornerTreeTarget.location : "בחר יעד");
  const selectedPlantLabel =
    selectedPlant?.nameHe ?? "אפשר לבחור יעד מתוך הדשבורד או מסך האדניות";
  const inspectionSteps = selectedPlant
    ? getPlantInspectionSteps(selectedPlant)
    : [
        {
          id: "photo",
          title: "בקשת צילום",
          note: "צלם עכשיו את כל הצמח בתוך הפריים, ורק אם צריך הוסף גם צילום קרוב.",
        },
        {
          id: "detail",
          title: "צילום נוסף אם חסר",
          note: "אם חלק מהעלים, הגבעול או בסיס האדנית לא נראים, נבקש השלמה.",
        },
        {
          id: "question",
          title: "שאלת אימות אפשרית",
          note: "אם עדיין חסר הקשר, תופיע שאלה קצרה אחת לפני שנמשיך לניתוח.",
        },
      ];

  return (
    <div className="space-y-8">
      <section>
        <p className="text-metric text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          {selectedAreaLabel}
        </p>
        <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
          צילום ובדיקה
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
          ברירת המחדל כאן היא צילום חי מהטלפון. אחרי הצילום נבקש לכל היותר השלמת תמונה או
          שאלת אימות קצרה אחת.
        </p>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="paper-soft rounded-[1.45rem] p-4">
                <p className="text-metric text-xs uppercase tracking-[0.22em] text-on-surface-muted">
                  יעד נבחר
                </p>
                <p className="mt-2 font-semibold">{selectedTargetLabel}</p>
              </div>
              <div className="paper-soft rounded-[1.45rem] p-4">
                <p className="text-metric text-xs uppercase tracking-[0.22em] text-on-surface-muted">
                  צמח נבחר
                </p>
                <p className="mt-2 font-semibold">{selectedPlantLabel}</p>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="paper-soft rounded-[1.8rem] px-6 py-12 text-center">
              <Icon className="mx-auto text-5xl text-primary" name="add_a_photo" />
              <h2 className="mt-4 font-headline text-2xl font-extrabold">צלם עכשיו</h2>
              <p className="mt-2 text-on-surface-muted">הפעולה הראשית פותחת את המצלמה החיה.</p>
              <p className="mt-1 text-sm text-on-surface-muted">
                אם יש בעיה מקומית, הוסף אחר כך גם קלוז־אפ נקי של האזור עצמו.
              </p>
              <div className="mx-auto mt-6 max-w-md space-y-3 text-right text-sm text-on-surface-muted">
                <p>{inspectionSteps[0]?.note}</p>
                <p>{inspectionSteps[1]?.note}</p>
                <p>תאורה טבעית עדיפה על צל כבד או פלאש קרוב.</p>
              </div>
              <PhotoCaptureActions
                className="mx-auto mt-6 max-w-xl"
                cameraLabel="צלם עכשיו בטלפון"
                galleryLabel="או בחר תמונה קיימת"
              />
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">הקשר קצר</h2>
            <div className="mt-6">
              <label className="block">
                <span className="text-sm font-semibold text-on-surface-muted">מה אתה רוצה לבדוק?</span>
                <textarea
                  className="studio-field studio-textarea mt-4"
                  defaultValue={
                    selectedPlant
                      ? `צילמתי את ${selectedPlant.nameHe} ואני רוצה לוודא אם חסר צילום נוסף או אימות לפני הניתוח.`
                      : "אפשר להוסיף כאן הקשר קצר שיעזור ל-AI להבין מה אתה בודק."
                  }
                />
              </label>
            </div>

            <div className="mt-8">
              <p className="text-sm font-semibold text-on-surface-muted">אם תרצה להחליף יעד</p>
              <div className="mt-4 flex flex-wrap gap-3">
                {planters.map((planter, index) => (
                  <button
                    key={planter.id}
                    className={[
                      "rounded-full px-4 py-2 text-sm font-semibold transition",
                      selectedPlanter
                        ? selectedPlanter.id === planter.id
                          ? "bg-terracotta text-white shadow-paper"
                          : "bg-surface-plain text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]"
                        : index === 0
                          ? "bg-terracotta text-white shadow-paper"
                          : "bg-surface-plain text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]",
                    ].join(" ")}
                    type="button"
                  >
                    {planter.title}
                  </button>
                ))}
                <button
                  className={[
                    "rounded-full px-4 py-2 text-sm font-semibold transition",
                    selectedPlant?.planterId === "tree"
                      ? "bg-terracotta text-white shadow-paper"
                      : "bg-surface-plain text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]",
                  ].join(" ")}
                  type="button"
                >
                  {cornerTreeTarget.title}
                </button>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-8 lg:col-span-5">
          <section className="assistant-wash rounded-[2rem] p-6">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <h2 className="font-headline text-2xl font-extrabold text-caution">איך ה-AI מתקדם</h2>
            </div>
            <div className="mt-5 space-y-4">
              {inspectionSteps.map((step, index) => (
                <div key={step.id} className="paper-soft rounded-[1.4rem] p-4">
                  <p className="text-metric text-xs uppercase tracking-[0.22em] text-primary">
                    שלב 0{index + 1}
                  </p>
                  <p className="mt-2 text-sm font-semibold">{step.title}</p>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">{step.note}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">
              שאלות אפשריות על {selectedPlant?.nameHe ?? "הצמח"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-on-surface-muted">
              המסלול הזה לא נפתח לראיון ארוך. לכל צמח יכולה להופיע בקשת צילום אחת נוספת או
              שאלת אימות אחת.
            </p>
            <div className="mt-5 space-y-3">
              {[
                inspectionSteps[0]?.note,
                inspectionSteps[1]?.note,
                inspectionSteps[2]?.note,
              ].map((question, index) => (
                <div key={question} className="paper-soft rounded-[1.4rem] p-4">
                  <p className="text-metric text-xs font-semibold uppercase tracking-[0.25em] text-primary">
                    מצב {index + 1}
                  </p>
                  <p className="mt-2 font-semibold">{question}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              <Button className="w-full" variant="secondary">
                <Icon name="fact_check" />
                אמת פרט
              </Button>
              <Button className="w-full" variant="secondary">
                <Icon name="photo_camera" />
                צלם שוב
              </Button>
              <Button className="w-full">
                <Icon name="send" />
                המשך לניתוח
              </Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
