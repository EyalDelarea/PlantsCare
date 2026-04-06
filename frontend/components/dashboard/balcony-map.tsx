import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { balconyMeta, getPlantsByPlanter, planters } from "@/lib/mock-data";

export function BalconyMap() {
  return (
    <section className="overflow-hidden rounded-[2rem] bg-surface-low p-5 shadow-paper md:p-8">
      <div className="flex items-center justify-between gap-4 border-b border-outline-soft/30 pb-4">
        <div>
          <h2 className="font-headline text-2xl font-extrabold text-primary">
            מפת המרפסת
          </h2>
          <p className="mt-1 text-sm text-on-surface-muted">
            סידור אמיתי של 4 מיכלים ועץ פינתי
          </p>
        </div>
        <span className="rounded-full bg-surface-plain px-3 py-1 text-sm text-metric text-on-surface-muted">
          {balconyMeta.dimensions}
        </span>
      </div>

      <div className="mt-6 rounded-[1.75rem] bg-surface-plain p-5 md:p-8">
        <div
          className="grid grid-cols-5 gap-3 md:gap-4"
          dir="ltr"
        >
          {planters.map((planter) => {
            const planterPlants = getPlantsByPlanter(planter.id);
            return (
              <Link
                key={planter.id}
                className="group flex min-h-[136px] flex-col justify-between rounded-[1.35rem] bg-surface-high p-3 transition hover:-translate-y-0.5 hover:bg-surface-highest"
                dir="rtl"
                href={`/planters/${planter.id}`}
              >
                <div>
                  <p className="text-sm font-bold text-primary">{planter.title}</p>
                  <p className="mt-1 text-xs text-on-surface-muted">{planter.location}</p>
                </div>

                <div className="space-y-2">
                  {planterPlants.map((plant) => (
                    <div key={plant.id} className="flex items-center justify-between gap-2">
                      <span className="line-clamp-1 text-xs font-medium text-on-surface">
                        {plant.nameHe}
                      </span>
                      <span
                        className={[
                          "h-2.5 w-2.5 rounded-full",
                          plant.status === "חיוני"
                            ? "bg-secondary"
                            : plant.status === "דישון"
                              ? "bg-primary"
                              : plant.status === "מעקב"
                                ? "bg-caution"
                                : "bg-error",
                        ].join(" ")}
                      />
                    </div>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {planters.map((planter) => {
            const planterPlants = getPlantsByPlanter(planter.id);
            return (
              <div key={`summary-${planter.id}`} className="rounded-2xl bg-surface-low p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-primary">{planter.title}</p>
                    <p className="mt-1 text-sm text-on-surface-muted">{planter.summary}</p>
                  </div>
                  <StatusPill status={planterPlants[0]?.status ?? "מעקב"} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 rounded-[1.35rem] bg-secondary/10 p-4">
          <p className="text-sm font-bold text-secondary">עץ פינתי</p>
          <p className="mt-1 text-sm text-on-surface-muted">{balconyMeta.cornerTree}</p>
        </div>
      </div>
    </section>
  );
}
