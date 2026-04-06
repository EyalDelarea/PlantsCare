import Link from "next/link";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { getPlantById, getPlantInspectionSteps, getPlanterById } from "@/lib/mock-data";
import { formatHebrewDate, percent, relativeDays } from "@/lib/utils";

export default function PlantDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const plant = getPlantById(params.id);

  if (!plant) {
    notFound();
  }

  const planter = getPlanterById(plant.planterId);
  const inspectionSteps = getPlantInspectionSteps(plant);
  const captureHref = planter
    ? `/logs/new?planter=${planter.id}&plant=${plant.id}`
    : `/logs/new?plant=${plant.id}`;

  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-4">
            <StatusPill status={plant.status} />
            <span className="text-sm text-metric text-on-surface-muted">
              ID: {plant.id.toUpperCase()}
            </span>
          </div>
          <h1 className="mt-4 font-headline text-5xl font-extrabold tracking-tight md:text-7xl">
            {plant.nameHe}
          </h1>
          <p className="mt-3 text-lg text-on-surface-muted">
            {plant.location}
            {planter ? ` · ${planter.exposure}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button href={`/compare?plant=${plant.id}`}>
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
            <img alt={plant.nameHe} className="aspect-[4/3] w-full object-cover" src={plant.image} />
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-extrabold">היסטוריית צילום</h2>
              <Link className="text-sm font-semibold text-primary" href={`/compare?plant=${plant.id}`}>
                פתח השוואה
              </Link>
            </div>
            <div className="no-scrollbar mt-5 flex gap-4 overflow-x-auto pb-1">
              {plant.gallery.map((image, index) => (
                <div key={`${plant.id}-${image}`} className="min-w-[148px] overflow-hidden rounded-[1.4rem] bg-surface-plain">
                  <img
                    alt={`${plant.nameHe} ${index + 1}`}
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
              {plant.timeline.map((item) => (
                <div key={`${item.date}-${item.label}`} className="grid gap-4 md:grid-cols-[110px_1fr]">
                  <p className="text-sm font-semibold text-metric text-on-surface-muted">
                    {formatHebrewDate(item.date)}
                  </p>
                  <div className="rounded-[1.4rem] bg-surface-plain p-4">
                    <p className="font-semibold">{item.label}</p>
                    <p className="mt-2 text-sm leading-6 text-on-surface-muted">{item.note}</p>
                  </div>
                </div>
              ))}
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
                <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                  השקיה אחרונה
                </p>
                <p className="mt-2 font-semibold">{relativeDays(plant.lastWatered)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                  רגישות לחום
                </p>
                <p className="mt-2 font-semibold">{plant.careProfile.heat}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                  סגנון השקיה
                </p>
                <p className="mt-2 font-semibold">{plant.careProfile.watering}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                  רעילות
                </p>
                <p className="mt-2 font-semibold">{plant.careProfile.toxicity}</p>
              </div>
            </div>

            <div className="mt-6 space-y-3 rounded-[1.4rem] bg-surface-plain p-4">
              {plant.careProfile.notes.map((note) => (
                <div key={note} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" />
                  <p className="text-sm leading-6 text-on-surface-muted">{note}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] border border-tertiary/20 bg-tertiary/10 p-6 shadow-paper backdrop-blur">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <h2 className="font-headline text-2xl font-extrabold text-caution">
                תובנות AI
              </h2>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                  תצפיות
                </p>
                <ul className="mt-3 space-y-2">
                  {plant.observations.map((item) => (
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
                  <p className="text-sm font-bold text-primary">{percent(plant.confidence)}</p>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-outline-soft/50">
                  <div
                    className="h-full rounded-full bg-terracotta"
                    style={{ width: percent(plant.confidence) }}
                  />
                </div>
                <p className="mt-4 text-sm leading-6 text-on-surface-muted">
                  {plant.uncertainty}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                  פעולה מוצעת
                </p>
                <p className="mt-3 text-sm leading-7">{plant.recommendedAction}</p>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">נתוני מיקרו</h2>
            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-[1.4rem] bg-surface-plain p-4">
                <p className="text-sm text-on-surface-muted">טמפרטורה</p>
                <p className="mt-2 font-semibold text-metric">{plant.metrics.temperatureC}°C</p>
              </div>
              <div className="rounded-[1.4rem] bg-surface-plain p-4">
                <p className="text-sm text-on-surface-muted">לחות</p>
                <p className="mt-2 font-semibold text-metric">{plant.metrics.soilMoisture}%</p>
              </div>
              <div className="rounded-[1.4rem] bg-surface-plain p-4">
                <p className="text-sm text-on-surface-muted">שעות אור</p>
                <p className="mt-2 font-semibold text-metric">{plant.metrics.sunHours}</p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
