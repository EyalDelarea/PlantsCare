import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import type { BalconyRead, HealthStatus, PlanterRead } from "@/lib/types";

function isCornerTreePlanter(planter: PlanterRead) {
  return planter.name.includes("עץ") || planter.location_description?.includes("פינה") || planter.plants.length === 1;
}

export function BalconyMap({ balcony }: { balcony: BalconyRead }) {
  const treePlanter = balcony.planters.find(isCornerTreePlanter);
  const planters = balcony.planters
    .filter((planter) => !isCornerTreePlanter(planter))
    .sort((left, right) => left.order_index - right.order_index);

  return (
    <section className="overflow-hidden rounded-[1.7rem] bg-surface-low p-4 shadow-paper md:rounded-[2rem] md:p-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
            פריסת האדניות
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-on-surface-muted">
            כל אדנית מוצגת בנפרד לפי הסדר במרפסת. לחץ על אדנית או על העץ, ואז נעבור לצמח שאתה
            רוצה לבדוק.
          </p>
        </div>
        <span className="text-metric text-sm text-on-surface-muted">
          {balcony.location} · {balcony.orientation}
        </span>
      </div>

      <div className="mt-5 rounded-[1.45rem] bg-surface p-3 md:mt-7 md:rounded-[1.75rem] md:p-5">
        <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-5">
          {planters.map((planter) => {
            return (
              <Link
                key={planter.id}
                className="paper-soft group flex flex-col justify-between rounded-[1.3rem] p-4 transition hover:-translate-y-1 md:min-h-[220px] md:rounded-[1.55rem] md:p-5"
                href={`/planters/${planter.id}`}
              >
                <div>
                  <p className="text-metric text-xs uppercase tracking-[0.24em] text-primary">
                    {planter.name}
                  </p>
                  <p className="mt-2 text-sm text-on-surface-muted">
                    {planter.location_description ?? "אדנית פעילה"}
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  {planter.plants.map((plant) => (
                    <div key={plant.id} className="flex items-center justify-between gap-2">
                      <div>
                        <p className="line-clamp-2 text-sm font-medium text-on-surface">
                          {plant.name_he}
                        </p>
                        <p className="mt-1 text-xs text-on-surface-muted">
                          עמדה {plant.position_label}
                        </p>
                      </div>
                      <StatusPill className="text-xs" status={plant.status as HealthStatus} />
                    </div>
                  ))}
                </div>

                <div className="pt-4 text-sm font-semibold text-primary">פתח אדנית</div>
              </Link>
            );
          })}

          {treePlanter ? (
            <Link
              className="col-span-2 flex flex-col justify-between rounded-[1.3rem] bg-[#eef3e3] p-4 transition hover:-translate-y-1 md:min-h-[220px] md:rounded-[1.55rem] md:p-5 xl:col-span-1"
              href={`/plants/${treePlanter.plants[0]?.slug ?? ""}`}
            >
              <div>
                <p className="text-metric text-xs uppercase tracking-[0.24em] text-secondary">
                  {treePlanter.name}
                </p>
                <p className="mt-2 font-semibold text-secondary">
                  {treePlanter.location_description ?? "פינת המרפסת"}
                </p>
              </div>

              <div className="mt-4 space-y-3">
                <p className="text-sm leading-6 text-on-surface-muted">
                  צילום רחב של כל הכתר, ואז צילום קרוב אם יש אזור שנראה חלש או יבש.
                </p>
                {treePlanter.plants[0] ? (
                  <StatusPill status={treePlanter.plants[0].status as HealthStatus} />
                ) : null}
              </div>

              <div className="pt-4 text-sm font-semibold text-secondary">פתח את העץ</div>
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
