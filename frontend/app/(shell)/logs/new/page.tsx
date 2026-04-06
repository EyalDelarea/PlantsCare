import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { planters } from "@/lib/mock-data";

export default function NewLogPage() {
  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
          Capture Flow
        </p>
        <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
          עדכון יומן והעלאה
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
          מסך מובייל ראשון לדיווח מהיר: צילום, שיוך למיכל, סימון השקיה, ושליחת שאלות המשך ל-AI.
        </p>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="rounded-[1.8rem] border border-dashed border-outline-soft bg-surface-plain px-6 py-12 text-center">
              <Icon className="mx-auto text-5xl text-primary" name="add_a_photo" />
              <h2 className="mt-4 font-headline text-2xl font-extrabold">גרור תמונות לכאן</h2>
              <p className="mt-2 text-on-surface-muted">
                או פתח מצלמה מהנייד והעלה מספר תמונות בבת אחת.
              </p>
              <Button className="mt-6">בחר קבצים</Button>
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">שיוך למיכל</h2>
            <div className="mt-5 flex flex-wrap gap-3">
              {planters.map((planter, index) => (
                <button
                  key={planter.id}
                  className={[
                    "rounded-full px-4 py-2 text-sm font-semibold transition",
                    index === 0
                      ? "bg-terracotta text-white"
                      : "bg-surface-plain text-on-surface ring-1 ring-outline-soft/40",
                  ].join(" ")}
                  type="button"
                >
                  {planter.title}
                </button>
              ))}
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="rounded-[1.4rem] bg-surface-plain p-4">
                <span className="text-sm font-semibold text-on-surface-muted">הערות</span>
                <textarea
                  className="mt-3 h-32 w-full resize-none bg-transparent text-sm outline-none"
                  defaultValue="צילמתי את כל המיכל והחרצית עדיין נראית עייפה בשמש."
                />
              </label>

              <div className="space-y-4 rounded-[1.4rem] bg-surface-plain p-4">
                <label className="flex items-center justify-between gap-4">
                  <span className="font-semibold">סמן שהשקיתי</span>
                  <input className="h-5 w-5 accent-primary" defaultChecked type="checkbox" />
                </label>
                <label className="flex items-center justify-between gap-4">
                  <span className="font-semibold">השקיה עד נגר</span>
                  <input className="h-5 w-5 accent-primary" defaultChecked type="checkbox" />
                </label>
                <label className="flex items-center justify-between gap-4">
                  <span className="font-semibold">שלח ל-AI מיד</span>
                  <input className="h-5 w-5 accent-primary" defaultChecked type="checkbox" />
                </label>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-8 lg:col-span-5">
          <section className="rounded-[2rem] border border-tertiary/20 bg-tertiary/10 p-6 shadow-paper backdrop-blur">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <h2 className="font-headline text-2xl font-extrabold text-caution">סטטוס ניתוח</h2>
            </div>
            <div className="mt-5 space-y-4">
              <div className="rounded-[1.4rem] bg-surface-plain/80 p-4">
                <p className="text-sm font-semibold">העלאה הסתיימה</p>
                <p className="mt-2 text-sm text-on-surface-muted">
                  4 תמונות מקור ו-4 תמונות תצוגה מקדימה נשמרו מקומית.
                </p>
              </div>
              <div className="rounded-[1.4rem] bg-surface-plain/80 p-4">
                <p className="text-sm font-semibold">AI ממתין לשאלת המשך</p>
                <p className="mt-2 text-sm text-on-surface-muted">
                  האם החרצית התאוששה עד הערב או שנשארה כפופה?
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">שאלות המשך</h2>
            <div className="mt-5 space-y-3">
              {[
                "האם הכפיפות מופיעה רק בשעות הצהריים?",
                "האם בוצעה השקיה ישירות לקרקע או גם על העלים?",
                "יש סימני אבקה לבנה על העלים?",
              ].map((question, index) => (
                <div key={question} className="rounded-[1.4rem] bg-surface-plain p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
                    שאלה {index + 1}
                  </p>
                  <p className="mt-2 font-semibold">{question}</p>
                </div>
              ))}
            </div>
            <Button className="mt-6 w-full">שמור ושלח לניתוח</Button>
          </section>
        </div>
      </div>
    </div>
  );
}
