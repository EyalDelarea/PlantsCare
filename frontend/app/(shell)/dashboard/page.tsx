import Link from "next/link";

import { BalconyMap } from "@/components/dashboard/balcony-map";
import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import type { BalconyRead, HealthStatus, PlantRead } from "@/lib/types";
import { relativeDays } from "@/lib/utils";

function isCornerTreePlanter(planter: BalconyRead["planters"][number]) {
  return planter.name.includes("עץ") || planter.location_description?.includes("פינה") || planter.plants.length === 1;
}

function formatWateredAt(value: string | null) {
  return value ? relativeDays(value) : "אין עדיין תיעוד";
}

function getRecentPlants(plants: PlantRead[]) {
  return [...plants].sort((left, right) => {
    const leftTime = left.last_watered ? new Date(left.last_watered).getTime() : 0;
    const rightTime = right.last_watered ? new Date(right.last_watered).getTime() : 0;
    return rightTime - leftTime;
  });
}

export default async function DashboardPage() {
  try {
    const [balcony, plants] = await Promise.all([balconyApi.getBalcony(), balconyApi.getPlants()]);
    const recentPlants = getRecentPlants(plants);
    const mainPlanters = balcony.planters.filter((planter) => !isCornerTreePlanter(planter));
    const treePlanter = balcony.planters.find(isCornerTreePlanter);
    const hasOperationalData = plants.some(
      (plant) => Boolean(plant.image || plant.last_watered || plant.ai_summary),
    );
    const attentionCount = plants.filter((plant) => plant.status !== "חיוני").length;
    const aiHighlights = balcony.planters.flatMap((planter) => planter.ai_notes).slice(0, 3);

    if (balcony.planters.length === 0 || plants.length === 0) {
      return (
        <ReadState
          title="אין עדיין נתוני מרפסת"
          description="ה-backend עלה, אבל אין כרגע נתונים לשטח הזה. לאחר ה-seed תוכל לראות כאן את האדניות, הצמחים והסטטוסים."
          actions={
            <>
              <Button href="/planters">
                <Icon name="table_bar" />
                פתח אדניות
              </Button>
              <Button href="/dashboard" variant="secondary">
                <Icon name="refresh" />
                רענן
              </Button>
            </>
          }
        />
      );
    }

    if (!hasOperationalData) {
      return (
        <div className="space-y-6 md:space-y-10">
          <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-3">
              <p className="text-metric text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                {balcony.location} · {balcony.orientation}
              </p>
              <h1 className="font-headline text-3xl font-extrabold tracking-tight sm:text-4xl md:text-6xl">
                {balcony.name}
              </h1>
              <p className="max-w-3xl text-base leading-7 text-on-surface-muted sm:text-lg sm:leading-8">
                מבנה המרפסת כבר מוכן: האדניות, העץ והצמחים קבועים. עדיין אין היסטוריית
                צילומים, יומן או ניתוחים, כך שהמסך מתחיל נקי וללא נתונים סינתטיים.
              </p>
            </div>

            <div className="grid gap-3 sm:flex sm:flex-wrap">
              <Button className="w-full sm:w-auto" href="/logs/new">
                <Icon name="photo_camera" />
                התחל בדיקה ראשונה
              </Button>
              <Button className="w-full sm:w-auto" href="/planters" variant="secondary">
                <Icon name="table_bar" />
                פתח אדניות
              </Button>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
            <div className="paper-soft rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
              <div className="flex items-end justify-between gap-3 md:block">
                <p className="text-sm leading-6 text-on-surface-muted">צמחים קבועים</p>
                <p className="font-headline text-3xl font-extrabold text-primary md:mt-3 md:text-4xl">
                  {plants.length}
                </p>
              </div>
            </div>
            <div className="paper-soft rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
              <div className="flex items-end justify-between gap-3 md:block">
                <p className="text-sm leading-6 text-on-surface-muted">אדניות קבועות</p>
                <p className="font-headline text-3xl font-extrabold text-primary md:mt-3 md:text-4xl">
                  {mainPlanters.length}
                </p>
              </div>
            </div>
            <div className="paper-soft col-span-2 rounded-[1.45rem] p-4 md:col-span-1 md:rounded-[1.7rem] md:p-5">
              <div className="flex items-end justify-between gap-3 md:block">
                <p className="text-sm leading-6 text-on-surface-muted">עץ פינתי</p>
                <p className="font-headline text-2xl font-extrabold text-primary md:mt-3 md:text-3xl">
                  {treePlanter ? "פעיל" : "לא קיים"}
                </p>
              </div>
            </div>
          </section>

          <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
            <BalconyMap balcony={balcony} />
            <section className="space-y-5 rounded-[1.7rem] bg-surface-low p-5 shadow-paper md:rounded-[2rem] md:p-6">
              <div>
                <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
                  עדיין אין היסטוריה
                </h2>
                <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                  עוד לא נשמרו צילומים, השקיות או סיכומי בדיקה. ברגע שתצלם צמח ראשון, כאן
                  יתחילו להופיע הפעילות, ההשוואות וההמלצות האמיתיות.
                </p>
              </div>

              <div className="space-y-4">
                {mainPlanters.map((planter) => (
                  <Link
                    key={planter.id}
                    className="paper-soft flex items-center justify-between rounded-[1.35rem] px-4 py-3 transition hover:-translate-y-0.5 md:rounded-[1.5rem] md:py-4"
                    href={`/planters/${planter.id}`}
                  >
                    <div>
                      <p className="font-semibold">{planter.name}</p>
                      <p className="mt-1 text-sm text-on-surface-muted">
                        {planter.plants.map((plant) => plant.name_he).join(" · ")}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-on-surface-muted">
                      {planter.plants.length} צמחים
                    </p>
                  </Link>
                ))}
              </div>

              <div className="assistant-wash rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
                <div className="flex items-center gap-3">
                  <Icon className="text-tertiary" filled name="info" />
                  <p className="font-semibold text-caution">מה יהיה דינמי בהמשך?</p>
                </div>
                <div className="mt-4 space-y-3 text-sm leading-6 text-on-surface">
                  {[
                    "צילומים יישמרו בשרת ויופיעו כאן רק אחרי שימוש אמיתי.",
                    "יומן הפעילות יישאר ריק עד שתתחיל לתעד בפועל.",
                    "הסטטוסים וההשוואות יתבססו רק על נתונים אמיתיים שתצבור.",
                  ].map((item) => (
                    <p key={item}>{item}</p>
                  ))}
                </div>
              </div>
            </section>
          </section>
        </div>
      );
    }

    return (
      <div className="space-y-6 md:space-y-10">
        <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <p className="text-metric text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              {balcony.location} · {balcony.orientation}
            </p>
            <h1 className="font-headline text-3xl font-extrabold tracking-tight sm:text-4xl md:text-6xl">
              {balcony.name}
            </h1>
            <p className="max-w-3xl text-base leading-7 text-on-surface-muted sm:text-lg sm:leading-8">
              לוח מצב שקט למרפסת: מה דורש צילום, איפה ה-AI ממתין לשאלה, ומה מצב האדניות היום.
            </p>
          </div>

          <div className="grid gap-3 sm:flex sm:flex-wrap">
            <Button className="w-full sm:w-auto" href="/logs/new">
              <Icon name="photo_camera" />
              צילום חדש
            </Button>
            <Button className="w-full sm:w-auto" href="/planters" variant="secondary">
              <Icon name="table_bar" />
              פתח אדניות
            </Button>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          <div className="paper-soft rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
            <div className="flex items-end justify-between gap-3 md:block">
              <p className="text-sm leading-6 text-on-surface-muted">צמחים הדורשים בדיקה</p>
              <p className="font-headline text-3xl font-extrabold text-primary md:mt-3 md:text-4xl">
                {attentionCount}
              </p>
            </div>
          </div>
          <div className="paper-soft rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
            <div className="flex items-end justify-between gap-3 md:block">
              <p className="text-sm leading-6 text-on-surface-muted">אדניות פעילות</p>
              <p className="font-headline text-3xl font-extrabold text-primary md:mt-3 md:text-4xl">
                {mainPlanters.length}
              </p>
            </div>
          </div>
          <div className="paper-soft col-span-2 rounded-[1.45rem] p-4 md:col-span-1 md:rounded-[1.7rem] md:p-5">
            <div className="flex items-end justify-between gap-3 md:block">
              <p className="text-sm leading-6 text-on-surface-muted">השקיה אחרונה</p>
              <p className="font-headline text-2xl font-extrabold text-primary md:mt-3 md:text-3xl">
                {formatWateredAt(recentPlants[0]?.last_watered ?? null)}
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
          <BalconyMap balcony={balcony} />
          <section className="space-y-5 rounded-[1.7rem] bg-surface-low p-5 shadow-paper md:rounded-[2rem] md:p-6">
            <div>
              <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
                דורש טיפול היום
              </h2>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                צמחים שבהם כדאי לצלם, לבדוק, או לענות לשאלת אימות.
              </p>
            </div>

            <div className="space-y-4">
              {recentPlants
                .filter((plant) => plant.status !== "חיוני")
                .slice(0, 4)
                .map((plant) => (
                  <Link
                    key={plant.slug}
                    className="paper-soft flex items-center justify-between rounded-[1.35rem] px-4 py-3 transition hover:-translate-y-0.5 md:rounded-[1.5rem] md:py-4"
                    href={`/plants/${plant.slug}`}
                  >
                    <div>
                      <p className="font-semibold">{plant.name_he}</p>
                      <p className="mt-1 text-sm text-on-surface-muted">{plant.location}</p>
                      <p className="mt-2 text-sm text-on-surface-muted">{plant.ai_summary}</p>
                    </div>
                    <StatusPill status={plant.status as HealthStatus} />
                  </Link>
                ))}

              {treePlanter?.plants[0] ? (
                <Link
                  className="paper-soft flex items-center justify-between rounded-[1.35rem] px-4 py-3 transition hover:-translate-y-0.5 md:rounded-[1.5rem] md:py-4"
                  href={`/plants/${treePlanter.plants[0].slug}`}
                >
                  <div>
                    <p className="font-semibold">{treePlanter.name}</p>
                    <p className="mt-1 text-sm text-on-surface-muted">
                      {treePlanter.location_description ?? "פינת המרפסת"}
                    </p>
                  </div>
                  <StatusPill status={treePlanter.plants[0].status as HealthStatus} />
                </Link>
              ) : null}
            </div>

            <div className="assistant-wash rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
              <div className="flex items-center gap-3">
                <Icon className="text-tertiary" filled name="auto_awesome" />
                <p className="font-semibold text-caution">סיכום AI</p>
              </div>
              <div className="mt-4 space-y-4 text-sm leading-6 text-on-surface">
                {(aiHighlights.length > 0 ? aiHighlights : ["אין כרגע הערות AI חדשות."]).map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            </div>
          </section>
        </section>

        <section className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr] lg:gap-8">
          <section className="rounded-[1.7rem] bg-surface-low p-5 shadow-paper md:rounded-[2rem] md:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
                  פעילות אחרונה
                </h2>
                <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                  צמחים שנבדקו לאחרונה לפי זמן השקיה.
                </p>
              </div>
              <Button className="w-full sm:w-auto" href="/planters" variant="secondary">
                <Icon name="table_bar" />
                כל האדניות
              </Button>
            </div>

            <div className="mt-6 space-y-4">
              {recentPlants.slice(0, 3).map((plant) => (
                <div key={plant.slug} className="paper-soft rounded-[1.35rem] p-4 md:rounded-[1.6rem]">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold">{plant.name_he}</p>
                      <p className="mt-1 text-sm text-on-surface-muted">
                        {plant.ai_summary ?? plant.location}
                      </p>
                    </div>
                    <p className="text-metric text-xs text-on-surface-muted">
                      {formatWateredAt(plant.last_watered)}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-primary">{plant.status}</p>
                    <p className="text-sm text-on-surface-muted">{plant.location}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[1.7rem] bg-surface-low p-5 shadow-paper md:rounded-[2rem] md:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
                  מצב האדניות
                </h2>
                <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                  מבט מהיר על הסטטוס והצמחים בכל אדנית.
                </p>
              </div>
              <Button className="w-full sm:w-auto" href="/planters" variant="secondary">
                <Icon name="table_bar" />
                כל האדניות
              </Button>
            </div>

            <div className="mt-6 grid gap-4">
              {mainPlanters.map((planter) => {
                const latestWatered = planter.plants
                  .map((plant) => plant.last_watered)
                  .filter((date): date is string => Boolean(date))
                  .sort((left, right) => new Date(right).getTime() - new Date(left).getTime())[0];

                return (
                  <Link
                    key={planter.id}
                    className="paper-soft rounded-[1.35rem] p-4 transition hover:-translate-y-0.5 md:rounded-[1.6rem]"
                    href={`/planters/${planter.id}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-semibold">{planter.name}</p>
                        <p className="mt-1 text-sm text-on-surface-muted">
                          {planter.summary ?? planter.location_description ?? "אדנית פעילה"}
                        </p>
                      </div>
                      <StatusPill status={planter.status as HealthStatus} />
                    </div>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <div>
                        <p className="text-sm text-on-surface-muted">צמחים</p>
                        <p className="mt-1 font-semibold">{planter.plants.length}</p>
                      </div>
                      <div>
                        <p className="text-sm text-on-surface-muted">השקיה אחרונה</p>
                        <p className="mt-1 font-semibold">{formatWateredAt(latestWatered ?? null)}</p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </section>
      </div>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לטעון את נתוני המרפסת.";

    return (
      <ReadState
        title="לא הצלחנו לטעון את הדשבורד"
        description={message}
        actions={
          <>
            <Button href="/dashboard">
              <Icon name="refresh" />
              נסה שוב
            </Button>
            <Button href="/planters" variant="secondary">
              <Icon name="table_bar" />
              עבור לאדניות
            </Button>
          </>
        }
      />
    );
  }
}
