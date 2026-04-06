import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { balconyMeta, cornerTreeTarget, getPlantById, getPlantsByPlanter, planters } from "@/lib/mock-data";

export function BalconyMap() {
  const cornerTree = getPlantById(cornerTreeTarget.id);

  return (
    <section className="overflow-hidden rounded-[2rem] bg-surface-low p-5 shadow-paper md:p-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-headline text-2xl font-extrabold text-primary">פריסת האדניות</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-on-surface-muted">
            כל אדנית מוצגת בנפרד לפי הסדר במרפסת. לחץ על אדנית או על העץ, ואז נעבור לצמח שאתה
            רוצה לבדוק.
          </p>
        </div>
        <span className="text-metric text-sm text-on-surface-muted">
          {balconyMeta.dimensions}
        </span>
      </div>

      <div className="mt-7 rounded-[1.75rem] bg-surface p-4 md:p-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {planters.map((planter) => {
            const planterPlants = getPlantsByPlanter(planter.id);
            return (
              <Link
                key={planter.id}
                className="paper-soft group flex min-h-[220px] flex-col justify-between rounded-[1.55rem] p-5 transition hover:-translate-y-1"
                href={`/planters/${planter.id}`}
              >
                <div>
                  <p className="text-metric text-xs uppercase tracking-[0.24em] text-primary">
                    {planter.title}
                  </p>
                  <p className="mt-2 text-sm text-on-surface-muted">{planter.location}</p>
                </div>

                <div className="space-y-3">
                  {planterPlants.map((plant) => (
                    <div key={plant.id} className="flex items-center justify-between gap-2">
                      <div>
                        <p className="line-clamp-1 text-sm font-medium text-on-surface">
                          {plant.nameHe}
                        </p>
                        <p className="mt-1 text-xs text-on-surface-muted">
                          עמדה {plant.positionLabel}
                        </p>
                      </div>
                      <StatusPill className="text-xs" status={plant.status} />
                    </div>
                  ))}
                </div>

                <div className="pt-3 text-sm font-semibold text-primary">פתח אדנית</div>
              </Link>
            );
          })}

          <Link
            className="flex min-h-[220px] flex-col justify-between rounded-[1.55rem] bg-[#eef3e3] p-5 transition hover:-translate-y-1"
            href={`/logs/new?plant=${cornerTreeTarget.id}`}
          >
            <div>
              <p className="text-metric text-xs uppercase tracking-[0.24em] text-secondary">
                {cornerTreeTarget.title}
              </p>
              <p className="mt-2 font-semibold text-secondary">{cornerTreeTarget.subtitle}</p>
            </div>

            <div className="space-y-3">
              <p className="text-sm leading-6 text-on-surface-muted">
                צילום רחב של כל הכתר, ואז צילום קרוב אם יש אזור שנראה חלש או יבש.
              </p>
              {cornerTree ? <StatusPill status={cornerTree.status} /> : null}
            </div>

            <div className="pt-3 text-sm font-semibold text-secondary">צלם את העץ</div>
          </Link>
        </div>
      </div>
    </section>
  );
}
