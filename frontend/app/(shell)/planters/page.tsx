import Link from "next/link";

import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import type { HealthStatus, PlanterRead } from "@/lib/types";

function isCornerTreePlanter(planter: PlanterRead) {
  return planter.name.includes("עץ") || planter.location_description?.includes("פינה") || planter.plants.length === 1;
}

export default async function PlantersPage() {
  try {
    const planters = await balconyApi.getPlanters();
    const mainPlanters = planters.filter((planter) => !isCornerTreePlanter(planter));
    const treePlanter = planters.find(isCornerTreePlanter);

    if (planters.length === 0) {
      return (
        <ReadState
          title="אין עדיין אדניות"
          description="לא נמצאו אדניות ב-backend. לאחר ה-seed תראה כאן את ארבע האדניות והעץ הפינתי."
          actions={
            <Button href="/dashboard" variant="secondary">
              חזרה לדשבורד
            </Button>
          }
        />
      );
    }

    return (
      <div className="space-y-6 md:space-y-8">
        <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
              מבנה המרפסת
            </p>
            <h1 className="mt-3 font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
              אדניות
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-muted sm:text-base">
              המבנה הקבוע של ארבע האדניות והעץ. התיעוד, הסטטוסים והצילומים יתחילו להופיע רק
              אחרי שימוש אמיתי.
            </p>
          </div>
          <Button className="w-full sm:w-auto" href="/logs/new">בדיקה חדשה</Button>
        </section>

        <div className="grid gap-4 sm:gap-5">
          {mainPlanters.map((planter) => (
            <Link
              key={planter.id}
              className="white-card grid gap-5 overflow-hidden rounded-[14px] p-4 transition hover:-translate-y-0.5 sm:p-5 md:grid-cols-[1.1fr_0.9fr]"
              href={`/planters/${planter.id}`}
            >
              <div className="min-w-0 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
                      {planter.location_description ?? "אדנית"}
                    </p>
                    <h2 className="mt-2 font-headline text-xl font-extrabold sm:text-2xl">{planter.name}</h2>
                    <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                      {planter.summary ?? "אדנית פעילה עם כמה צמחים במעקב."}
                    </p>
                  </div>
                  <StatusPill className="shrink-0 text-xs sm:text-sm" status={planter.status as HealthStatus} />
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {planter.plants.map((plant) => (
                    <div key={plant.id} className="paper-soft rounded-[12px] p-4">
                      <p className="text-xs text-on-surface-muted">עמדה {plant.position_label}</p>
                      <p className="mt-2 font-semibold">{plant.name_he}</p>
                      <p className="mt-1 text-sm leading-6 text-on-surface-muted">
                        {plant.ai_summary ?? "עדיין אין תיעוד לצמח הזה."}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="min-w-0 space-y-4">
                {planter.plants[0]?.image ? (
                  <img
                    alt={planter.name}
                    className="aspect-[4/3] w-full rounded-[12px] object-cover"
                    src={planter.plants[0].image ?? ""}
                  />
                ) : (
                  <div className="aspect-[4/3] w-full rounded-[12px] bg-surface-plain" />
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[12px] bg-surface-plain p-4">
                    <p className="text-sm text-on-surface-muted">צמחים</p>
                    <p className="mt-2 font-semibold">{planter.plants.length}</p>
                  </div>
                  <div className="rounded-[12px] bg-surface-plain p-4">
                    <p className="text-sm text-on-surface-muted">צילומים שמורים</p>
                    <p className="mt-2 font-semibold">
                      {planter.plants.filter((plant) => Boolean(plant.image)).length}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {treePlanter ? (
          <section className="assistant-wash rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-metric text-xs font-medium tracking-[0.18em] text-secondary">
                  {treePlanter.name}
                </p>
                <h2 className="mt-2 font-headline text-xl font-extrabold text-secondary sm:text-2xl">
                  {treePlanter.location_description ?? "פינת המרפסת"}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-on-surface-muted">
                  צילום רחב של כל הכתר, ואז צילום קרוב אם יש אזור שנראה חלש או יבש.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3">
                <Button className="w-full sm:w-auto" href={`/plants/${treePlanter.plants[0]?.slug ?? ""}`}>
                  פתח את העץ
                </Button>
                <Button className="w-full sm:w-auto" href="/dashboard" variant="secondary">
                  חזרה לדשבורד
                </Button>
              </div>
            </div>

            <div className="mt-6 grid gap-3 md:grid-cols-2">
              {treePlanter.plants.map((plant) => (
                <div key={plant.id} className="white-card rounded-[14px] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{plant.name_he}</p>
                      <p className="mt-1 text-sm text-on-surface-muted">{plant.location}</p>
                    </div>
                    <StatusPill status={plant.status as HealthStatus} />
                  </div>
                  <p className="mt-3 text-sm leading-6 text-on-surface-muted">
                    {plant.ai_summary ?? "עדיין אין תיעוד לעץ הזה."}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לטעון את רשימת האדניות.";

    return (
      <ReadState
        title="לא הצלחנו לטעון את האדניות"
        description={message}
        actions={
          <>
            <Button href="/planters">נסה שוב</Button>
            <Button href="/dashboard" variant="secondary">
              חזרה לדשבורד
            </Button>
          </>
        }
      />
    );
  }
}
