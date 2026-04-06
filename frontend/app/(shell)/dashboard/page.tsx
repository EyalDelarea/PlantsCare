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
  return value ? relativeDays(value) : "לא ידוע";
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

    return (
      <div className="space-y-8 md:space-y-10">
        <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-4">
            <p className="text-metric text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              {balcony.location} · {balcony.orientation}
            </p>
            <h1 className="font-headline text-4xl font-extrabold tracking-tight md:text-6xl">
              {balcony.name}
            </h1>
            <p className="max-w-3xl text-lg leading-8 text-on-surface-muted">
              לוח מצב שקט למרפסת: מה דורש צילום, איפה ה-AI ממתין לשאלה, ומה מצב האדניות היום.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button href="/logs/new">
              <Icon name="photo_camera" />
              צילום חדש
            </Button>
            <Button href="/planters" variant="secondary">
              <Icon name="table_bar" />
              פתח אדניות
            </Button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="paper-soft rounded-[1.7rem] p-5">
            <p className="text-sm text-on-surface-muted">צמחים הדורשים בדיקה</p>
            <p className="mt-3 font-headline text-4xl font-extrabold text-primary">{attentionCount}</p>
          </div>
          <div className="paper-soft rounded-[1.7rem] p-5">
            <p className="text-sm text-on-surface-muted">אדניות פעילות</p>
            <p className="mt-3 font-headline text-4xl font-extrabold text-primary">
              {mainPlanters.length}
            </p>
          </div>
          <div className="paper-soft rounded-[1.7rem] p-5">
            <p className="text-sm text-on-surface-muted">השקיה אחרונה</p>
            <p className="mt-3 font-headline text-3xl font-extrabold text-primary">
              {formatWateredAt(recentPlants[0]?.last_watered ?? null)}
            </p>
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <BalconyMap balcony={balcony} />
          <section className="space-y-6 rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div>
              <h2 className="font-headline text-2xl font-extrabold text-primary">דורש טיפול היום</h2>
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
                    className="paper-soft flex items-center justify-between rounded-[1.5rem] px-4 py-4 transition hover:-translate-y-0.5"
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
                  className="paper-soft flex items-center justify-between rounded-[1.5rem] px-4 py-4 transition hover:-translate-y-0.5"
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

            <div className="assistant-wash rounded-[1.7rem] p-5">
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

        <section className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-headline text-2xl font-extrabold text-primary">פעילות אחרונה</h2>
                <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                  צמחים שנבדקו לאחרונה לפי זמן השקיה.
                </p>
              </div>
              <Button href="/planters" variant="secondary">
                <Icon name="table_bar" />
                כל האדניות
              </Button>
            </div>

            <div className="mt-6 space-y-4">
              {recentPlants.slice(0, 3).map((plant) => (
                <div key={plant.slug} className="paper-soft rounded-[1.6rem] p-4">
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

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-headline text-2xl font-extrabold text-primary">מצב האדניות</h2>
                <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                  מבט מהיר על הסטטוס והצמחים בכל אדנית.
                </p>
              </div>
              <Button href="/planters" variant="secondary">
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
                    className="paper-soft rounded-[1.6rem] p-4 transition hover:-translate-y-0.5"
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
