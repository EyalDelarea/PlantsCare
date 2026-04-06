import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { userProfile } from "@/lib/mock-data";

export default function SettingsPage() {
  return (
    <div className="space-y-6 md:space-y-8">
      <section className="space-y-2">
        <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
          סביבת המערכת
        </p>
        <h1 className="font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
          הגדרות מערכת
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-on-surface-muted sm:text-base">
          מסך תצוגה בלבד בשלב הזה. המשתמש, השירותים המקומיים והפרטיות עדיין לא מחוברים
          לפעולות אמת.
        </p>
      </section>

      <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
        <section className="white-card space-y-5 rounded-[14px] p-4 shadow-paper md:col-span-2 md:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <img
              alt={userProfile.name}
              className="h-16 w-16 rounded-[12px] object-cover sm:h-20 sm:w-20"
              src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80"
            />
            <div>
              <h2 className="font-headline text-xl font-extrabold sm:text-2xl">{userProfile.name}</h2>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">{userProfile.email}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                שם מלא
              </span>
              <input
                className="w-full border-b-2 border-outline-soft bg-transparent px-0 py-3 outline-none transition focus:border-primary"
                defaultValue={userProfile.name}
                type="text"
              />
            </label>
            <label className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                תפקיד
              </span>
              <input
                className="w-full border-b-2 border-outline-soft bg-transparent px-0 py-3 outline-none transition focus:border-primary"
                defaultValue={userProfile.role}
                type="text"
              />
            </label>
          </div>

          <Button className="w-full sm:w-auto">עדכון פרטים</Button>
        </section>

        <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-xl font-extrabold sm:text-2xl">סטטוס מערכת</h2>
            <span className="h-3 w-3 rounded-full bg-secondary" />
          </div>

          <div className="mt-6 space-y-4">
            <div className="flex gap-4 rounded-[12px] bg-surface-low p-4">
              <Icon className="text-secondary" name="smart_toy" />
              <div>
                <p className="font-semibold">AI Backend</p>
                <p className="mt-1 text-sm text-on-surface-muted">Demo only · no live backend yet</p>
              </div>
            </div>
            <div className="flex gap-4 rounded-[12px] bg-surface-low p-4">
              <Icon className="text-primary" name="database" />
              <div>
                <p className="font-semibold">אחסון מקומי</p>
                <p className="mt-1 text-sm text-on-surface-muted">Static placeholder data only</p>
              </div>
            </div>
          </div>

          <Button className="mt-6 w-full" variant="secondary" disabled>
            <Icon name="refresh" />
            דיאגנוסטיקה תתווסף בהמשך
          </Button>
        </section>

        <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-xl font-extrabold sm:text-2xl">שפה וכיווניות</h2>
              <p className="mt-2 text-sm text-on-surface-muted">עברית מלאה עם RTL</p>
            </div>
            <Icon className="text-on-surface-muted" name="language" />
          </div>
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between border-b border-outline-soft/20 py-3">
              <span className="text-on-surface-muted">שפת ממשק</span>
              <span className="font-semibold text-primary">עברית</span>
            </div>
            <div className="flex items-center justify-between border-b border-outline-soft/20 py-3">
              <span className="text-on-surface-muted">כיווניות</span>
              <span className="font-semibold">RTL</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-on-surface-muted">יחידות</span>
              <span className="font-semibold">מטרי</span>
            </div>
          </div>
        </section>

        <section className="assistant-wash rounded-[1.45rem] p-4 shadow-paper md:col-span-2 md:p-5">
          <div className="flex gap-4">
            <div className="rounded-[1rem] bg-tertiary/20 p-3 text-caution">
              <Icon name="robot_2" />
            </div>
            <div>
              <h2 className="font-headline text-xl font-extrabold text-caution sm:text-2xl">
                עוזר הטיפול האוטומטי
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-on-surface sm:text-base">
                זהו אזור מידע בלבד. ניתוחי AI, היסטוריה מצטברת ואחסון מקומי יתווספו רק
                אחרי חיבור backend אמיתי.
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
                <Button className="w-full sm:w-auto" variant="secondary" disabled>
                  הגדרות פרטיות
                </Button>
                <Button className="w-full sm:w-auto" variant="secondary" disabled>
                  ניקוי היסטוריה
                </Button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
