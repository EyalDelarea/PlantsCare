import Link from "next/link";

import { BalconyMap } from "@/components/dashboard/balcony-map";
import { OverdueAlert } from "@/components/dashboard/overdue-alert";
import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi, systemSettingsApi } from "@/lib/api";
import type { BalconyRead, HealthStatus, PlantRead } from "@/lib/types";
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

const emptyOperationalHighlights = [
  "צילומים יישמרו כאן רק אחרי בדיקות אמיתיות מהשטח.",
  "השקיות אחרונות וסיכומי AI יופיעו אחרי התיעוד הראשון.",
  "מצב האדניות יישאר נקי עד שתתחיל לצבור היסטוריה אמיתית.",
];

function isCornerTreePlanter(planter: BalconyRead["planters"][number]) {
  return planter.name.includes("עץ") || planter.location_description?.includes("פינה") || planter.plants.length === 1;
}

function formatWateredAt(value: string | null) {
  return value ? relativeDays(value) : "—";
}

function getRecentPlants(plants: PlantRead[]) {
  return [...plants].sort((left, right) => {
    const leftTime = left.last_watered ? new Date(left.last_watered).getTime() : 0;
    const rightTime = right.last_watered ? new Date(right.last_watered).getTime() : 0;
    return rightTime - leftTime;
  });
}

function DashboardHeader({ balcony }: { balcony: BalconyRead }) {
  return (
    <section className="space-y-2">
      <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
        {balcony.location} · {balcony.orientation}
      </p>
      <h1 className="font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
        {balcony.name}
      </h1>
    </section>
  );
}

function DashboardStats({
  attentionCount,
  plantersCount,
  lastWateredLabel,
}: {
  attentionCount: number;
  plantersCount: number;
  lastWateredLabel: string;
}) {
  const items = [
    { label: "צריכים בדיקה", value: attentionCount.toString() },
    { label: "אדניות פעילות", value: plantersCount.toString() },
    { label: "השקיה אחרונה", value: lastWateredLabel },
  ];

  return (
    <section className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
      {items.map((item) => (
        <div
          key={item.label}
          className="white-card flex min-w-[112px] flex-1 flex-col rounded-[12px] px-4 py-3.5"
        >
          <p className="font-headline text-2xl font-extrabold leading-none text-primary sm:text-3xl">
            {item.value}
          </p>
          <p className="mt-2 text-xs leading-5 text-on-surface-muted">{item.label}</p>
        </div>
      ))}
    </section>
  );
}

function DashboardSummaryCard({ items }: { items: string[] }) {
  return (
    <section className="assistant-wash rounded-[1.45rem] p-4 md:rounded-[1.7rem] md:p-5">
      <div className="flex items-center gap-3">
        <Icon className="text-tertiary" filled name="auto_awesome" />
        <p className="font-semibold text-caution">סיכום AI</p>
      </div>
      <div className="mt-4 space-y-3 text-sm leading-6 text-on-surface">
        {items.map((item) => (
          <p key={item}>{item}</p>
        ))}
      </div>
    </section>
  );
}

function MobileMapSection({ balcony }: { balcony: BalconyRead }) {
  return (
    <details className="white-card overflow-hidden rounded-[14px] lg:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-on-surface [&::-webkit-details-marker]:hidden">
        <span>פריסת אדניות</span>
        <Icon className="text-on-surface-muted" name="expand_more" />
      </summary>
      <div className="border-t border-surface-low p-2">
        <BalconyMap balcony={balcony} />
      </div>
    </details>
  );
}

function daysSinceCheck(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
}

function lastCheckedLabel(days: number | null): string {
  if (days === null) return "לא נבדק עדיין";
  if (days === 0) return "נבדק היום";
  if (days === 1) return "נבדק אתמול";
  return `נבדק לפני ${days} ימים`;
}

function AttentionPlantCard({ plant, heatWaveActive }: { plant: PlantRead; heatWaveActive: boolean }) {
  const days = daysSinceCheck(plant.last_checked_at);
  const isOverdue = days !== null && days > 3;
  return (
    <article
      className={`white-card rounded-[14px] px-3 py-3 sm:px-4${isOverdue ? " border-caution/40 bg-caution/5" : ""}`}
    >
      <div className="flex flex-row-reverse items-start justify-between gap-4">
        <Link className="min-w-0 flex-1 text-right" href={`/plants/${plant.slug}`}>
          <p className="text-base font-semibold text-on-surface">{plant.name_he}</p>
          <p className="mt-1 text-sm text-on-surface-muted">{plant.location}</p>
          <p className={`mt-1 text-xs${isOverdue ? " font-semibold text-caution" : " text-on-surface-muted"}`}>
            {lastCheckedLabel(days)}
          </p>
          {plant.ai_summary ? (
            <p className="mt-2 overflow-hidden text-xs leading-5 text-on-surface-muted [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">
              {plant.ai_summary}
            </p>
          ) : null}
        </Link>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <StatusPill className="text-xs sm:text-sm" status={plant.status as HealthStatus} />
          {plant.status !== "חיוני" ? (
            <Link
              className="inline-flex items-center gap-1 rounded-lg border border-[#f3c9bc] bg-[#fff5f1] px-2 py-1 text-xs font-bold text-primary"
              href={`/logs/new?plant=${plant.slug}`}
            >
              <Icon className="text-[0.95rem]" name="photo_camera" />
              צלם
            </Link>
          ) : null}
        </div>
      </div>
      {plant.toxicity_warning && (
        <div className="mt-2 flex items-center gap-2 rounded-[1rem] border border-error/30 bg-error/10 px-4 py-3 text-sm font-semibold text-error">
          <span>⚠</span>
          <span>{plant.toxicity_warning}</span>
        </div>
      )}
      {heatWaveActive && isHeatSensitive(plant) ? (
        <div className="mt-2 flex items-center gap-2 rounded-[10px] border border-[#e65100]/30 bg-[#fff3e0] px-3 py-2 text-xs font-semibold text-[#e65100]">
          <span>☀</span>
          <span>מזג אוויר חם — בדוק תסמיני עקה</span>
        </div>
      ) : null}
    </article>
  );
}

export default async function DashboardPage() {
  try {
    const [balcony, plants, heatWaveSettings] = await Promise.all([
      balconyApi.getBalcony(),
      balconyApi.getPlants(),
      systemSettingsApi.get().catch(() => ({ heat_wave_active: false })),
    ]);
    const recentPlants = getRecentPlants(plants);
    const mainPlanters = balcony.planters.filter((planter) => !isCornerTreePlanter(planter));
    const hasOperationalData = plants.some(
      (plant) => Boolean(plant.image || plant.last_watered || plant.ai_summary),
    );
    const attentionCount = plants.filter((plant) => plant.status !== "חיוני").length;
    const attentionPlants = recentPlants.filter((plant) => plant.status !== "חיוני");
    const aiHighlights = balcony.planters.flatMap((planter) => planter.ai_notes).slice(0, 3);
    const lastWatered = recentPlants.find((plant) => plant.last_watered)?.last_watered ?? null;
    const summaryItems = aiHighlights.length
      ? aiHighlights
      : hasOperationalData
        ? ["אין כרגע הערות AI חדשות."]
        : emptyOperationalHighlights;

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
      <div className="space-y-6 md:space-y-8">
        <DashboardHeader balcony={balcony} />

        <DashboardStats
          attentionCount={attentionCount}
          lastWateredLabel={hasOperationalData ? formatWateredAt(lastWatered) : "—"}
          plantersCount={mainPlanters.length}
        />

        <OverdueAlert plants={plants} />

        {hasOperationalData ? (
          <section className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)] lg:items-start lg:gap-8">
            <div className="space-y-4">
              <section className="space-y-1">
                <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
                  דורש טיפול היום
                </h2>
                <p className="text-sm leading-6 text-on-surface-muted">
                  צמחים שכדאי לצלם, לבדוק או להשלים עבורם מעקב היום.
                </p>
              </section>

              {attentionPlants.length > 0 ? (
                <div className="space-y-3">
                  {attentionPlants.map((plant) => (
                    <AttentionPlantCard key={plant.id} heatWaveActive={heatWaveSettings.heat_wave_active} plant={plant} />
                  ))}
                </div>
              ) : (
                <div className="white-card rounded-[14px] p-5">
                  <p className="font-semibold text-on-surface">אין כרגע צמחים שדורשים טיפול.</p>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                    כל הצמחים מסומנים כיציבים כרגע. אפשר לעבור לרשימת הצמחים או לצלם בדיקה חדשה.
                  </p>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button className="w-full sm:w-auto" href="/logs/new">
                      <Icon name="photo_camera" />
                      צילום חדש
                    </Button>
                    <Button className="w-full sm:w-auto" href="/plants" variant="secondary">
                      <Icon name="potted_plant" />
                      פתח צמחים
                    </Button>
                  </div>
                </div>
              )}

              <MobileMapSection balcony={balcony} />
              <div className="lg:hidden">
                <DashboardSummaryCard items={summaryItems} />
              </div>
            </div>

            <aside className="hidden space-y-4 lg:block">
              <BalconyMap balcony={balcony} />
              <DashboardSummaryCard items={summaryItems} />
            </aside>
          </section>
        ) : (
          <section className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.95fr)] lg:items-start lg:gap-8">
            <div className="space-y-4">
              <section className="space-y-1">
                <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
                  עדיין אין פעילות שמורה
                </h2>
                <p className="text-sm leading-6 text-on-surface-muted">
                  המבנה כבר קיים, אבל עוד לא נשמרו צילומים, השקיות או סיכומי בדיקה שימלאו את הדשבורד.
                </p>
              </section>

              <div className="white-card rounded-[14px] p-5">
                <p className="font-semibold text-on-surface">התחל בצילום ראשון כדי להפעיל את הדשבורד.</p>
                <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                  אחרי הבדיקה הראשונה יופיעו כאן ההיסטוריה, ההשקיה האחרונה וסיכומי ה-AI האמיתיים.
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button className="w-full sm:w-auto" href="/logs/new">
                    <Icon name="photo_camera" />
                    התחל בדיקה ראשונה
                  </Button>
                  <Button className="w-full sm:w-auto" href="/planters" variant="secondary">
                    <Icon name="table_bar" />
                    פתח אדניות
                  </Button>
                </div>
              </div>

              <MobileMapSection balcony={balcony} />
              <div className="lg:hidden">
                <DashboardSummaryCard items={summaryItems} />
              </div>
            </div>

            <aside className="hidden space-y-4 lg:block">
              <BalconyMap balcony={balcony} />
              <DashboardSummaryCard items={summaryItems} />
            </aside>
          </section>
        )}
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
