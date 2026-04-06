import Link from "next/link";

import { ReadState } from "@/components/read-state";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import type { HealthStatus } from "@/lib/types";
import { relativeDays } from "@/lib/utils";

function formatLastWatered(value: string | null) {
  return value ? relativeDays(value) : "אין רישום";
}

export default async function PlantsPage() {
  try {
    const plants = await balconyApi.getPlants();

    if (plants.length === 0) {
      return (
        <ReadState
          title="אין עדיין צמחים להצגה"
          description="השרת עלה, אבל כרגע לא הוחזרו צמחים חיים מה-backend."
        />
      );
    }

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
            רשימת הצמחים הקבועה במרפסת. שדות כמו צילום אחרון, השקיה וניתוח יישארו ריקים עד
            שתתחיל לתעד בפועל.
          </p>
        </section>

        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {plants.map((plant) => (
            <Link
              key={plant.slug}
              className="overflow-hidden rounded-[2rem] bg-surface-low shadow-paper transition hover:-translate-y-0.5"
              href={`/plants/${plant.slug}`}
            >
              {plant.image ? (
                <img
                  alt={plant.name_he}
                  className="aspect-[4/3] w-full object-cover"
                  src={plant.image}
                />
              ) : (
                <div className="aspect-[4/3] w-full bg-surface-plain" />
              )}
              <div className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                      {plant.location}
                    </p>
                    <h2 className="mt-2 font-headline text-2xl font-extrabold">
                      {plant.name_he}
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-muted">{plant.species}</p>
                  </div>
                  <StatusPill status={plant.status as HealthStatus} />
                </div>

                <p className="leading-7 text-on-surface-muted">
                  {plant.ai_summary ?? "עדיין אין לצמח הזה תיעוד, צילום או סיכום שמורים."}
                </p>

                <div className="grid grid-cols-3 gap-3 rounded-[1.4rem] bg-surface-plain p-4 text-sm">
                  <div>
                    <p className="text-on-surface-muted">אדנית</p>
                    <p className="mt-2 font-semibold">{plant.planter_name ?? "ללא"}</p>
                  </div>
                  <div>
                    <p className="text-on-surface-muted">השקיה</p>
                    <p className="mt-2 font-semibold">{formatLastWatered(plant.last_watered)}</p>
                  </div>
                  <div>
                    <p className="text-on-surface-muted">עמדה</p>
                    <p className="mt-2 font-semibold">{plant.position_label}</p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לטעון את רשימת הצמחים.";

    return (
      <ReadState
        title="לא הצלחנו לטעון את הצמחים"
        description={message}
      />
    );
  }
}
