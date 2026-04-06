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
      <div className="space-y-8">
        <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
              Balcony Planters
            </p>
            <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
              אדניות
            </h1>
            <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
              המבנה הקבוע של ארבע האדניות והעץ. התיעוד, הסטטוסים והצילומים יתחילו להופיע רק
              אחרי שימוש אמיתי.
            </p>
          </div>
          <Button href="/logs/new">בדיקה חדשה</Button>
        </section>

        <div className="grid gap-6">
          {mainPlanters.map((planter) => (
            <Link
              key={planter.id}
              className="grid gap-6 overflow-hidden rounded-[2rem] bg-surface-low p-5 shadow-paper transition hover:-translate-y-0.5 md:grid-cols-[1.25fr_1fr]"
              href={`/planters/${planter.id}`}
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.25em] text-primary">
                      {planter.location_description ?? "אדנית"}
                    </p>
                    <h2 className="mt-2 font-headline text-3xl font-extrabold">{planter.name}</h2>
                    <p className="mt-2 text-on-surface-muted">
                      {planter.summary ?? "אדנית פעילה עם כמה צמחים במעקב."}
                    </p>
                  </div>
                  <StatusPill status={planter.status as HealthStatus} />
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  {planter.plants.map((plant) => (
                    <div key={plant.id} className="rounded-[1.4rem] bg-surface-plain p-4">
                      <p className="text-xs text-on-surface-muted">עמדה {plant.position_label}</p>
                      <p className="mt-2 font-semibold">{plant.name_he}</p>
                      <p className="mt-1 text-sm text-on-surface-muted">
                        {plant.ai_summary ?? "עדיין אין תיעוד לצמח הזה."}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {planter.plants[0]?.image ? (
                  <img
                    alt={planter.name}
                    className="aspect-[4/3] w-full rounded-[1.6rem] object-cover"
                    src={planter.plants[0].image ?? ""}
                  />
                ) : (
                  <div className="aspect-[4/3] w-full rounded-[1.6rem] bg-surface-plain" />
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[1.4rem] bg-surface-plain p-4">
                    <p className="text-sm text-on-surface-muted">צמחים</p>
                    <p className="mt-2 font-semibold">{planter.plants.length}</p>
                  </div>
                  <div className="rounded-[1.4rem] bg-surface-plain p-4">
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
          <section className="rounded-[2rem] bg-[#eef3e3] p-6 shadow-paper">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-metric text-xs uppercase tracking-[0.24em] text-secondary">
                  {treePlanter.name}
                </p>
                <h2 className="mt-2 font-headline text-3xl font-extrabold text-secondary">
                  {treePlanter.location_description ?? "פינת המרפסת"}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-on-surface-muted">
                  צילום רחב של כל הכתר, ואז צילום קרוב אם יש אזור שנראה חלש או יבש.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button href={`/plants/${treePlanter.plants[0]?.slug ?? ""}`}>
                  פתח את העץ
                </Button>
                <Button href="/dashboard" variant="secondary">
                  חזרה לדשבורד
                </Button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {treePlanter.plants.map((plant) => (
                <div key={plant.id} className="rounded-[1.4rem] bg-surface/80 p-4">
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
