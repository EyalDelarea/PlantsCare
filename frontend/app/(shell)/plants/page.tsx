import Link from "next/link";

import { ReadState } from "@/components/read-state";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi, systemSettingsApi } from "@/lib/api";
import type { HealthStatus, PlantRead } from "@/lib/types";
import { relativeDays } from "@/lib/utils";

const HEAT_SENSITIVE_SPECIES = [
  "chrysanthemum morifolium",
  "thunbergia alata",
  "tropaeolum majus",
  "chlorophytum comosum",
];

function isHeatSensitive(plant: PlantRead): boolean {
  const species = plant.species.toLowerCase();
  return HEAT_SENSITIVE_SPECIES.some((s) => species.includes(s));
}

function formatLastWatered(value: string | null) {
  return value ? relativeDays(value) : "אין רישום";
}

export default async function PlantsPage() {
  try {
    const [plants, heatWaveSettings] = await Promise.all([
      balconyApi.getPlants(),
      systemSettingsApi.get().catch(() => ({ heat_wave_active: false })),
    ]);

    if (plants.length === 0) {
      return (
        <ReadState
          title="אין עדיין צמחים להצגה"
          description="השרת עלה, אבל כרגע לא הוחזרו צמחים חיים מה-backend."
        />
      );
    }

    return (
      <div className="space-y-6 md:space-y-8">
        <section className="space-y-2">
          <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
            אינדקס צמחים
          </p>
          <h1 className="font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
            צמחים
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-on-surface-muted sm:text-base">
            רשימת הצמחים הקבועה במרפסת. שדות כמו צילום אחרון, השקיה וניתוח יישארו ריקים עד
            שתתחיל לתעד בפועל.
          </p>
        </section>

        <div className="grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
          {plants.map((plant) => (
            <Link
              key={plant.slug}
              className="white-card overflow-hidden rounded-[14px] transition hover:-translate-y-0.5"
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
              <div className="space-y-4 p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
                      {plant.location}
                    </p>
                    <h2 className="mt-2 font-headline text-xl font-extrabold sm:text-2xl">
                      {plant.name_he}
                    </h2>
                    <p className="mt-1 text-sm text-on-surface-muted">{plant.species}</p>
                  </div>
                  <StatusPill className="shrink-0 text-xs sm:text-sm" status={plant.status as HealthStatus} />
                </div>
                {heatWaveSettings.heat_wave_active && isHeatSensitive(plant) ? (
                  <div className="flex items-center gap-2 rounded-[10px] border border-[#e65100]/30 bg-[#fff3e0] px-3 py-2 text-xs font-semibold text-[#e65100]">
                    <span>☀</span>
                    <span>מזג אוויר חם — בדוק תסמיני עקה</span>
                  </div>
                ) : null}

                <p className="text-sm leading-6 text-on-surface-muted">
                  {plant.ai_summary ?? "עדיין אין לצמח הזה תיעוד, צילום או סיכום שמורים."}
                </p>

                <div className="grid grid-cols-2 gap-3 rounded-[12px] bg-surface-plain p-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-on-surface-muted">אדנית</p>
                    <p className="mt-2 font-semibold">{plant.planter_name ?? "ללא"}</p>
                  </div>
                  <div>
                    <p className="text-on-surface-muted">השקיה</p>
                    <p className="mt-2 font-semibold">{formatLastWatered(plant.last_watered)}</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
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
