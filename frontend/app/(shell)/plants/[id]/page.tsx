import Link from "next/link";

import { AICardHeader } from "@/components/plants/ai-card-header";
import { PhotoTimeline } from "@/components/plants/photo-lightbox";
import { PlantedAtEditor } from "@/components/plants/planted-at-editor";
import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import type { HealthStatus } from "@/lib/types";
import { cn, formatHebrewDate, percent, relativeDays } from "@/lib/utils";

function formatMetric(value: number | null | undefined, suffix = "") {
  return value === null || value === undefined ? "לא זמין" : `${value}${suffix}`;
}

function getTrendTone(status: string) {
  const normalized = status.trim().toLowerCase();

  if (["חיוני", "healthy", "secondary", "success"].includes(normalized)) {
    return "border-secondary/15 bg-secondary/10 text-secondary";
  }

  if (
    ["מעקב", "warning", "caution", "tertiary", "primary", "דישון"].includes(normalized)
  ) {
    return "border-caution/15 bg-caution/10 text-caution";
  }

  if (
    ["צמא", "עומס חום", "stress", "critical", "error"].includes(normalized)
  ) {
    return "border-error/15 bg-error/10 text-error";
  }

  return "border-outline-soft bg-surface-plain text-on-surface-muted";
}

export default async function PlantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const [plant, statusHistory] = await Promise.all([
      balconyApi.getPlant(id),
      balconyApi.getPlantStatusHistory(id),
    ]);

    const planter = plant.planter;
    const captureHref = planter
      ? `/logs/new?planter=${planter.id}&plant=${plant.slug}`
      : `/logs/new?plant=${plant.slug}`;
    const timeline = statusHistory.length > 0 ? statusHistory : plant.timeline;
    const gallery =
      plant.gallery.length > 0
        ? plant.gallery
        : plant.image
          ? [
              {
                id: -1,
                image_url: plant.image,
                thumbnail_url: plant.image,
                capture_date: null,
                view_type: null,
                uploaded_at: null,
              },
            ]
          : [];
    const sortedGallery = [...gallery].sort((a, b) => {
      const aDate = a.capture_date ?? a.uploaded_at ?? ""
      const bDate = b.capture_date ?? b.uploaded_at ?? ""
      return new Date(aDate).getTime() - new Date(bDate).getTime()
    })

    const lastInspectionHint = plant.last_watered
      ? `מסלול בדיקה · בדיקה אחרונה ${relativeDays(plant.last_watered)}`
      : "מסלול בדיקה · לא בוצעה בדיקה עדיין";

    return (
      <div className="space-y-6 pb-24 md:space-y-8 md:pb-28 lg:space-y-10">
        <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-4">
              <StatusPill status={plant.status as HealthStatus} />
              <span className="text-sm text-metric text-on-surface-muted">ID: {plant.slug.toUpperCase()}</span>
            </div>
            {plant.toxicity_warning && (
              <div className="mt-4 flex items-center gap-2 rounded-[1rem] border border-error/30 bg-error/10 px-4 py-3 text-sm font-semibold text-error">
                <span>⚠</span>
                <span>{plant.toxicity_warning}</span>
              </div>
            )}
            {plant.care_warning && (
              <div className="mt-4 flex items-center gap-2 rounded-[1rem] border border-caution/30 bg-caution/10 px-4 py-3 text-sm font-semibold text-caution">
                <span>⚠</span>
                <span>{plant.care_warning}</span>
              </div>
            )}
            <h1 className="mt-4 font-headline text-3xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
              {plant.name_he}
            </h1>
            <p className="mt-3 text-lg text-on-surface-muted">
              {plant.location}
              {planter ? ` · ${planter.name}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Button className="w-full sm:w-auto" href={`/compare?plant=${plant.slug}`}>
              <Icon name="compare" />
              השוואה
            </Button>
            <Button className="w-full sm:w-auto" href={captureHref} variant="secondary">
              <Icon name="photo_camera" />
              צלם עכשיו
            </Button>
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-12 lg:[direction:ltr]">
          <div className="min-w-0 space-y-8 lg:col-span-7 lg:[direction:rtl]">
            <section className="overflow-hidden rounded-[1.4rem] shadow-paper sm:rounded-[2rem]">
              {plant.image ? (
                <img alt={plant.name_he} className="aspect-[4/3] w-full object-cover" src={plant.image} />
              ) : (
                <div className="aspect-[4/3] w-full bg-surface-plain" />
              )}
            </section>

            <section className="rounded-[1.4rem] bg-surface-low p-4 shadow-paper sm:rounded-[2rem] sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-xl font-extrabold sm:text-2xl">היסטוריית צילום</h2>
                <Link className="text-sm font-semibold text-primary" href={`/compare?plant=${plant.slug}`}>
                  פתח השוואה
                </Link>
              </div>
              <PhotoTimeline photos={sortedGallery} plantName={plant.name_he} />
            </section>

          </div>

          <div className="min-w-0 space-y-8 lg:col-span-5 lg:[direction:rtl]">
            <section className="rounded-[1.4rem] bg-surface-low p-4 shadow-paper sm:rounded-[2rem] sm:p-6">
              <div className="flex items-center gap-3">
                <Icon className="text-primary" name="water_drop" />
                <h2 className="font-headline text-xl font-extrabold sm:text-2xl">היסטוריית השקיה</h2>
              </div>
              <div className="mt-5 space-y-3">
                {plant.watering_history.some((e) => e.watered) ? (
                  plant.watering_history.filter((e) => e.watered).slice(0, 10).map((event) => (
                    <div
                      key={event.id}
                      className="flex items-start justify-between gap-3 rounded-[1rem] bg-surface-plain p-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="mt-0.5 h-2 w-2 rounded-full bg-secondary" />
                        <div>
                          <p className="text-sm font-semibold">{formatHebrewDate(event.date)}</p>
                          {event.notes && (
                            <p className="mt-0.5 text-xs text-on-surface-muted">{event.notes}</p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-0.5 text-xs font-semibold text-secondary">
                        הושקה
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-on-surface-muted">אין היסטוריית השקיה זמינה עדיין.</p>
                )}
              </div>
            </section>

            <section className="rounded-[1.4rem] border border-tertiary/20 bg-tertiary/10 p-4 shadow-paper backdrop-blur sm:rounded-[2rem] sm:p-6">
              <div className="flex flex-wrap items-start gap-3">
                <Icon className="text-tertiary" filled name="auto_awesome" />
                <h2 className="font-headline text-xl font-extrabold text-caution sm:text-2xl">כרטיס בריאות AI</h2>
                <AICardHeader
                  analysisId={plant.analysis_id ?? null}
                  initialStatus={plant.analysis_status ?? null}
                />
              </div>

              <div className="mt-5 space-y-5">
                {plant.trend && (
                  <div className={cn(
                    "inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold",
                    plant.trend === "משתפר" && "bg-secondary/15 text-secondary",
                    plant.trend === "יציב" && "bg-outline-soft/50 text-on-surface-muted",
                    plant.trend === "מדרדר" && "bg-error/10 text-error",
                  )}>
                    <span>{plant.trend === "משתפר" ? "↑" : plant.trend === "מדרדר" ? "↓" : "→"}</span>
                    <span>{plant.trend}</span>
                  </div>
                )}
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">תצפיות</p>
                  <ul className="mt-3 space-y-2">
                    {(plant.observations.length > 0 ? plant.observations : ["אין תצפיות זמינות"]).map((item) => (
                      <li key={item} className="flex gap-3">
                        <span className="mt-2 h-1.5 w-1.5 rounded-full bg-tertiary" />
                        <span className="text-sm leading-6">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                    בעיות אפשריות
                  </p>
                  <p className="mt-3 text-sm leading-7">{plant.issues.join(" · ") || "אין כרגע"}</p>
                </div>

                <div className="rounded-[1.4rem] bg-surface-plain/80 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">רמת ביטחון</p>
                    <p className="text-sm font-bold text-primary">
                      {plant.confidence !== null ? percent(plant.confidence) : "לא זמין"}
                    </p>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-outline-soft/50">
                    <div
                      className="h-full rounded-full bg-terracotta"
                      style={{ width: plant.confidence !== null ? percent(plant.confidence) : "0%" }}
                    />
                  </div>
                  <p className="mt-4 text-sm leading-6 text-on-surface-muted">
                    {plant.uncertainty ?? "אין אי-ודאות נוספת כרגע."}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">פעולה מוצעת</p>
                  <p className="mt-3 text-sm leading-7">
                    {plant.recommended_action ?? "אין פעולה מומלצת כרגע."}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-[1.4rem] bg-surface-low p-4 shadow-paper sm:rounded-[2rem] sm:p-6">
              <h2 className="font-headline text-xl font-extrabold sm:text-2xl">טיפול ומדדים</h2>
              <PlantedAtEditor initialPlantedAt={plant.planted_at} plantSlug={plant.slug} />

              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6">
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">השקיה אחרונה</p>
                  <p className="mt-2 font-semibold">
                    {plant.last_watered ? relativeDays(plant.last_watered) : "לא בוצעה עדיין"}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">רגישות לחום</p>
                  <p className="mt-2 font-semibold">{plant.care_profile?.heat ?? "לא זמין"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">סגנון השקיה</p>
                  <p className="mt-2 font-semibold">{plant.care_profile?.watering ?? "לא זמין"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">רעילות</p>
                  <p className="mt-2 font-semibold">
                    {plant.toxicity_warning ?? plant.care_profile?.toxicity ?? "לא זמין"}
                  </p>
                </div>
              </div>

              <div className="my-6 h-px bg-outline-soft/80" />

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-[1.4rem] bg-surface-plain p-4">
                  <p className="text-sm text-on-surface-muted">טמפרטורה</p>
                  <p className="mt-2 font-semibold text-metric">
                    {formatMetric(plant.metrics?.temperature_c, "°C")}
                  </p>
                </div>
                <div className="rounded-[1.4rem] bg-surface-plain p-4">
                  <p className="text-sm text-on-surface-muted">לחות</p>
                  <p className="mt-2 font-semibold text-metric">
                    {formatMetric(plant.metrics?.soil_moisture_pct, "%")}
                  </p>
                </div>
                <div className="col-span-2 rounded-[1.4rem] bg-surface-plain p-4 sm:col-span-1">
                  <p className="text-sm text-on-surface-muted">שעות אור</p>
                  <p className="mt-2 font-semibold text-metric">
                    {formatMetric(plant.metrics?.sun_hours)}
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-3 rounded-[1.4rem] bg-surface-plain p-4">
                {(plant.care_profile?.notes ?? []).length > 0 ? (
                  plant.care_profile?.notes.map((note) => (
                    <div key={note} className="flex gap-3">
                      <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" />
                      <p className="text-sm leading-6 text-on-surface-muted">{note}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-on-surface-muted">אין הערות טיפול נוספות.</p>
                )}
              </div>
            </section>
          </div>

          <section className="min-w-0 rounded-[1.4rem] bg-surface-low p-4 shadow-paper sm:rounded-[2rem] sm:p-6 lg:col-span-7 lg:[direction:rtl]">
            <div className="flex items-center gap-3">
              <Icon className="text-primary" name="history" />
              <div>
                <h2 className="font-headline text-xl font-extrabold sm:text-2xl">מגמת בריאות</h2>
                <p className="mt-1 text-sm text-on-surface-muted">
                  מעקב לפי הסטטוסים וההערות שנשמרו לאורך הזמן.
                </p>
              </div>
            </div>
            <div className="mt-6 space-y-5">
              {timeline.length > 0 ? (
                timeline.map((item) => (
                  <div
                    key={`${item.date}-${item.id}`}
                    className="grid gap-4 border-r border-outline-soft/80 pr-5 md:grid-cols-[128px_1fr]"
                  >
                    <p className="text-sm font-semibold text-metric text-on-surface-muted">
                      {formatHebrewDate(item.date)}
                    </p>
                    <div className="rounded-[1.4rem] bg-surface-plain p-4 shadow-[inset_0_0_0_1px_rgba(225,191,180,0.24)]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold",
                            getTrendTone(item.status),
                          )}
                        >
                          {item.label ?? item.status}
                        </span>
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-on-surface-muted">
                          {item.source}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-on-surface-muted">
                        {item.note ?? "אין הערה נוספת לסטטוס הזה."}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-on-surface-muted">אין היסטוריית מצב זמינה עדיין.</p>
              )}
            </div>
          </section>
        </div>

        <section className="safe-pb fixed bottom-0 left-0 right-0 z-50 hidden border-t border-white/10 bg-on-surface/95 px-4 pb-3 pt-3 text-white backdrop-blur lg:block">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-white">מסלול בדיקה</p>
              <p className="mt-1 text-sm text-white/75">{lastInspectionHint}</p>
            </div>
            <Button className="w-full sm:w-auto" href={captureHref}>
              <Icon name="photo_camera" />
              בצע בדיקה
            </Button>
          </div>
        </section>
      </div>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לטעון את פרטי הצמח.";

    return (
      <ReadState
        title="לא הצלחנו לטעון את פרטי הצמח"
        description={message}
        actions={
          <>
            <Button href="/plants">
              <Icon name="arrow_forward" />
              חזרה לצמחים
            </Button>
            <Button href="/dashboard" variant="secondary">
              חזרה לדשבורד
            </Button>
          </>
        }
      />
    );
  }
}
