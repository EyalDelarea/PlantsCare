import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { plants } from "@/lib/mock-data";
import { percent, relativeDays } from "@/lib/utils";

export default function PlantsPage() {
  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
          Plant Index
        </p>
        <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
          צמחים
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
          ספריית הצמחים הפעילים במרפסת, עם מצבי בריאות, היסטוריית צילום ותובנות טיפול.
        </p>
      </section>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {plants.map((plant) => (
          <Link
            key={plant.id}
            className="overflow-hidden rounded-[2rem] bg-surface-low shadow-paper transition hover:-translate-y-0.5"
            href={`/plants/${plant.id}`}
          >
            <img alt={plant.nameHe} className="aspect-[4/3] w-full object-cover" src={plant.image} />
            <div className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                    {plant.location}
                  </p>
                  <h2 className="mt-2 font-headline text-2xl font-extrabold">
                    {plant.nameHe}
                  </h2>
                  <p className="mt-1 text-sm text-on-surface-muted">{plant.species}</p>
                </div>
                <StatusPill status={plant.status} />
              </div>

              <p className="leading-7 text-on-surface-muted">{plant.aiSummary}</p>

              <div className="grid grid-cols-3 gap-3 rounded-[1.4rem] bg-surface-plain p-4 text-sm">
                <div>
                  <p className="text-on-surface-muted">אמון</p>
                  <p className="mt-2 font-semibold text-primary">{percent(plant.confidence)}</p>
                </div>
                <div>
                  <p className="text-on-surface-muted">השקיה</p>
                  <p className="mt-2 font-semibold">{relativeDays(plant.lastWatered)}</p>
                </div>
                <div>
                  <p className="text-on-surface-muted">חום</p>
                  <p className="mt-2 font-semibold text-metric">{plant.metrics.temperatureC}°C</p>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
