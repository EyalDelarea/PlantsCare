import Link from "next/link";

import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import { getPlantInspectionSteps } from "@/lib/inspection";
import type { HealthStatus } from "@/lib/types";
import { formatHebrewDate, percent, relativeDays } from "@/lib/utils";

function formatMetric(value: number | null | undefined, suffix = "") {
  return value === null || value === undefined ? "לא זמין" : `${value}${suffix}`;
}

export default async function PlantDetailPage({
  params,
}: {
  params: { id: string };
}) {
  try {
    const [plant, statusHistory] = await Promise.all([
      balconyApi.getPlant(params.id),
      balconyApi.getPlantStatusHistory(params.id),
    ]);

    const planter = plant.planter;
    const inspectionSteps = getPlantInspectionSteps({
      ...plant,
      issues: plant.issues,
      planter,
      follow_up_questions: plant.follow_up_questions,
    });
    const captureHref = planter
      ? `/logs/new?planter=${planter.id}&plant=${plant.slug}`
      : `/logs/new?plant=${plant.slug}`;
    const timeline = statusHistory.length > 0 ? statusHistory : plant.timeline;
    const gallery = plant.gallery.length > 0 ? plant.gallery : plant.image ? [plant.image] : [];

    return (
      <div className="space-y-10">
        <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-4">
              <StatusPill status={plant.status as HealthStatus} />
              <span className="text-sm text-metric text-on-surface-muted">ID: {plant.slug.toUpperCase()}</span>
              {plant.toxicity_warning ? (
                <span className="rounded-full bg-caution/10 px-3 py-1 text-xs font-semibold text-caution">
                  {plant.toxicity_warning}
                </span>
              ) : null}
            </div>
            <h1 className="mt-4 font-headline text-5xl font-extrabold tracking-tight md:text-7xl">
              {plant.name_he}
            </h1>
            <p className="mt-3 text-lg text-on-surface-muted">
              {plant.location}
              {planter ? ` · ${planter.name}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button href={`/compare?plant=${plant.slug}`}>
              <Icon name="compare" />
              השוואה
            </Button>
            <Button href={captureHref} variant="secondary">
              <Icon name="photo_camera" />
              צלם עכשיו
            </Button>
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section className="overflow-hidden rounded-[2rem] shadow-paper">
              {plant.image ? (
                <img alt={plant.name_he} className="aspect-[4/3] w-full object-cover" src={plant.image} />
              ) : (
                <div className="aspect-[4/3] w-full bg-surface-plain" />
              )}
            </section>

            <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-2xl font-extrabold">היסטוריית צילום</h2>
                <Link className="text-sm font-semibold text-primary" href={`/compare?plant=${plant.slug}`}>
                  פתח השוואה
                </Link>
              </div>
              <div className="no-scrollbar mt-5 flex gap-4 overflow-x-auto pb-1">
                {gallery.map((image, index) => (
                  <div
                    key={`${plant.slug}-${image}`}
                    className="min-w-[148px] overflow-hidden rounded-[1.4rem] bg-surface-plain"
                  >
                    <img
                      alt={`${plant.name_he} ${index + 1}`}
                      className="aspect-square w-[148px] object-cover"
                      src={image}
                    />
                    <div className="p-3">
                      <p className="text-sm font-semibold">
                        {index === 0 ? "היום" : index === 1 ? "לפני שבוע" : "לפני שבועיים"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
              <div className="flex items-center gap-3">
                <Icon className="text-primary" name="history" />
                <h2 className="font-headline text-2xl font-extrabold">היסטוריית מצב</h2>
              </div>
              <div className="mt-5 space-y-5">
                {timeline.length > 0 ? (
                  timeline.map((item) => (
                    <div key={`${item.date}-${item.id}`} className="grid gap-4 md:grid-cols-[110px_1fr]">
                      <p className="text-sm font-semibold text-metric text-on-surface-muted">
                        {formatHebrewDate(item.date)}
                      </p>
                      <div className="rounded-[1.4rem] bg-surface-plain p-4">
                        <p className="font-semibold">{item.label ?? item.status}</p>
                        <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                          {item.note ?? item.source}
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

          <div className="space-y-8 lg:col-span-5">
            <section className="assistant-wash rounded-[2rem] p-6">
              <div className="flex items-center gap-3">
                <Icon className="text-tertiary" filled name="auto_awesome" />
                <h2 className="font-headline text-2xl font-extrabold text-caution">
                  מסלול בדיקה לצמח הזה
                </h2>
              </div>

              <div className="mt-5 space-y-4">
                {inspectionSteps.map((step, index) => (
                  <div key={step.id} className="paper-soft rounded-[1.4rem] p-4">
                    <p className="text-metric text-xs uppercase tracking-[0.24em] text-primary">
                      שלב 0{index + 1}
                    </p>
                    <p className="mt-2 font-semibold">{step.title}</p>
                    <p className="mt-2 text-sm leading-6 text-on-surface-muted">{step.note}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <Button href={captureHref}>
                  <Icon name="photo_camera" />
                  פתח צילום חי
                </Button>
              </div>
            </section>

            <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
              <h2 className="font-headline text-2xl font-extrabold">פרופיל טיפול</h2>
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6">
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">השקיה אחרונה</p>
                  <p className="mt-2 font-semibold">
                    {plant.last_watered ? relativeDays(plant.last_watered) : "לא ידוע"}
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
                  <p className="mt-2 font-semibold">{plant.care_profile?.toxicity ?? "לא זמין"}</p>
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

            <section className="rounded-[2rem] border border-tertiary/20 bg-tertiary/10 p-6 shadow-paper backdrop-blur">
              <div className="flex items-center gap-3">
                <Icon className="text-tertiary" filled name="auto_awesome" />
                <h2 className="font-headline text-2xl font-extrabold text-caution">תובנות AI</h2>
              </div>

              <div className="mt-5 space-y-5">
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

            <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
              <h2 className="font-headline text-2xl font-extrabold">נתוני מיקרו</h2>
              <div className="mt-5 grid grid-cols-3 gap-3">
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
                <div className="rounded-[1.4rem] bg-surface-plain p-4">
                  <p className="text-sm text-on-surface-muted">שעות אור</p>
                  <p className="mt-2 font-semibold text-metric">
                    {formatMetric(plant.metrics?.sun_hours)}
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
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
