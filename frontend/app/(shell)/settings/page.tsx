import { Icon } from "@/components/ui/icon";
import { authApi } from "@/lib/api";

export default async function SettingsPage() {
  const [user, systemSettings] = await Promise.all([authApi.me(), authApi.getSettings()]);

  const memberSince = new Date(user.created_at).toLocaleDateString("he-IL", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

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
          פרטי המשתמש המחובר וסטטוס שירותי המערכת.
        </p>
      </section>

      <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
        <section className="white-card space-y-5 rounded-[14px] p-4 shadow-paper md:col-span-2 md:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-[12px] bg-primary/10 sm:h-20 sm:w-20">
              <Icon className="text-3xl text-primary sm:text-4xl" name="person" />
            </div>
            <div>
              <h2 className="font-headline text-xl font-extrabold sm:text-2xl">{user.username}</h2>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">חבר מאז {memberSince}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                שם משתמש
              </span>
              <p className="border-b-2 border-outline-soft/40 py-3 text-sm font-medium">{user.username}</p>
            </div>
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                מזהה משתמש
              </span>
              <p className="border-b-2 border-outline-soft/40 py-3 text-sm font-medium text-on-surface-muted">#{user.id}</p>
            </div>
          </div>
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
                <p className="mt-1 text-sm text-on-surface-muted">{systemSettings.ai_provider}</p>
              </div>
            </div>
            <div className="flex gap-4 rounded-[12px] bg-surface-low p-4">
              <Icon className="text-primary" name="database" />
              <div>
                <p className="font-semibold">אחסון</p>
                <p className="mt-1 text-sm text-on-surface-muted">PostgreSQL · MinIO</p>
              </div>
            </div>
          </div>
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
                מנוע ה-AI פעיל עם ספק <span className="font-semibold">{systemSettings.ai_provider}</span>.
                ניתוחי תמונה, היסטוריה מצטברת ולוגים זמינים דרך יומן הצילומים.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
