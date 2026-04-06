import Link from "next/link";

import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/ui/status-pill";
import { getPlantsByPlanter, getPlanterStatus, planters } from "@/lib/mock-data";

export default function PlantersPage() {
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
            מבט מרוכז על ארבע האדניות, מצב הלחות, והצמחים שיושבים בכל חזית.
          </p>
        </div>
        <Button href="/logs/new">דווח השקיה חדשה</Button>
      </section>

      <div className="grid gap-6">
        {planters.map((planter) => {
          const planterPlants = getPlantsByPlanter(planter.id);
          const planterStatus = getPlanterStatus(planter.id);
          return (
            <Link
              key={planter.id}
              className="grid gap-6 overflow-hidden rounded-[2rem] bg-surface-low p-5 shadow-paper transition hover:-translate-y-0.5 md:grid-cols-[1.25fr_1fr]"
              href={`/planters/${planter.id}`}
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.25em] text-primary">
                      {planter.location}
                    </p>
                    <h2 className="mt-2 font-headline text-3xl font-extrabold">
                      {planter.title}
                    </h2>
                  <p className="mt-2 text-on-surface-muted">{planter.summary}</p>
                </div>
                  <StatusPill status={planterStatus} />
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  {planterPlants.map((plant) => (
                    <div key={plant.id} className="rounded-[1.4rem] bg-surface-plain p-4">
                      <p className="text-xs text-on-surface-muted">עמדה {plant.positionLabel}</p>
                      <p className="mt-2 font-semibold">{plant.nameHe}</p>
                      <p className="mt-1 text-sm text-on-surface-muted">{plant.aiSummary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <img
                  alt={planter.title}
                  className="aspect-[4/3] w-full rounded-[1.6rem] object-cover"
                  src={planter.photo}
                />
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[1.4rem] bg-surface-plain p-4">
                    <p className="text-sm text-on-surface-muted">לחות</p>
                    <p className="mt-2 font-semibold">{planter.moistureLabel}</p>
                  </div>
                  <div className="rounded-[1.4rem] bg-surface-plain p-4">
                    <p className="text-sm text-on-surface-muted">השקיה הבאה</p>
                    <p className="mt-2 font-semibold">{planter.nextWatering}</p>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
