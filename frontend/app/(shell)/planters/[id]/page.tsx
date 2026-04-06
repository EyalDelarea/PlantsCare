import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getPlanterById, getPlantsByPlanter, logs, wateringEvents } from "@/lib/mock-data";
import { formatHebrewDay } from "@/lib/utils";

export default function PlanterDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const planter = getPlanterById(params.id);

  if (!planter) {
    notFound();
  }

  const planterPlants = getPlantsByPlanter(planter.id);
  const relatedLogs = logs.filter((log) =>
    log.plantIds.some((plantId) => planterPlants.some((plant) => plant.id === plantId)),
  );

  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-primary">
            {planter.location}
          </p>
          <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
            {planter.title}
          </h1>
          <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
            {planter.summary}. {planter.exposure}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button href="/logs/new">
            <Icon name="water_drop" />
            דווח השקיה
          </Button>
          <Button href="/logs/new" variant="secondary">
            <Icon name="photo_camera" />
            העלה תמונה
          </Button>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-extrabold">סידור שתילה</h2>
              <span className="rounded-full bg-surface-plain px-3 py-1 text-sm text-metric text-on-surface-muted">
                {planterPlants.length} עמדות
              </span>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {planterPlants.map((plant) => (
                <a
                  key={plant.id}
                  className="group overflow-hidden rounded-[1.6rem] bg-surface-plain transition hover:-translate-y-0.5"
                  href={`/plants/${plant.id}`}
                >
                  <img
                    alt={plant.nameHe}
                    className="aspect-square w-full object-cover"
                    src={plant.image}
                  />
                  <div className="space-y-2 p-4">
                    <p className="text-xs text-on-surface-muted">עמדה {plant.positionLabel}</p>
                    <p className="font-semibold">{plant.nameHe}</p>
                    <p className="text-sm text-on-surface-muted">{plant.aiSummary}</p>
                  </div>
                </a>
              ))}
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
              <div className="flex items-center gap-3">
                <Icon className="text-primary" name="water_drop" />
                <h2 className="font-headline text-2xl font-extrabold">השקיה אחרונה</h2>
              </div>
              <p className="mt-5 font-headline text-4xl font-extrabold">לפני 18 שעות</p>
              <p className="mt-2 text-on-surface-muted">
                השקיה עמוקה לכל המיכל. {planter.moistureLabel}
              </p>
              <div className="mt-6 rounded-[1.35rem] bg-surface-plain p-4">
                <p className="text-sm text-on-surface-muted">השקיה הבאה</p>
                <p className="mt-2 font-semibold text-primary">{planter.nextWatering}</p>
              </div>
            </div>

            <div className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
              <div className="flex items-center gap-3">
                <Icon className="text-primary" name="device_thermostat" />
                <h2 className="font-headline text-2xl font-extrabold">נתוני סביבה</h2>
              </div>
              <div className="mt-5 space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-muted">טמפרטורה נוכחית</span>
                  <span className="text-metric font-semibold">29°C</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-muted">לחות ממוצעת במצע</span>
                  <span className="text-metric font-semibold">54%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-muted">חשיפת אור</span>
                  <span className="text-metric font-semibold">8.4 שעות</span>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">תיעוד חזותי אחרון</h2>
            <div className="mt-5 grid grid-cols-12 gap-4">
              <div className="col-span-12 overflow-hidden rounded-[1.6rem] md:col-span-7">
                <img alt={planter.title} className="aspect-[4/3] w-full object-cover" src={planter.photo} />
              </div>
              <div className="col-span-12 grid gap-4 md:col-span-5">
                {planterPlants.slice(0, 2).map((plant) => (
                  <img
                    key={plant.id}
                    alt={plant.nameHe}
                    className="aspect-[4/3] w-full rounded-[1.6rem] object-cover"
                    src={plant.gallery[1] ?? plant.image}
                  />
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-8 lg:col-span-4">
          <section className="rounded-[2rem] border border-tertiary/20 bg-tertiary/10 p-6 shadow-paper backdrop-blur">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <h2 className="font-headline text-2xl font-extrabold text-caution">
                תובנות הסטודיו
              </h2>
            </div>
            <div className="mt-5 space-y-4">
              {planter.aiNotes.map((note) => (
                <div key={note} className="flex gap-4">
                  <span className="mt-1 h-10 w-1 rounded-full bg-tertiary" />
                  <p className="leading-7">{note}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">יומן פעולות</h2>
            <div className="mt-5 space-y-5">
              {relatedLogs.map((entry) => (
                <div key={entry.id} className="rounded-[1.4rem] bg-surface-plain p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                    {formatHebrewDay(entry.date)}
                  </p>
                  <p className="mt-2 font-semibold">{entry.title}</p>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">{entry.summary}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">ציר השקיה</h2>
            <div className="mt-5 border-r border-outline-soft/60 pr-4">
              {wateringEvents.map((event) => (
                <div key={event.id} className="relative py-3">
                  <span className="absolute -right-[22px] top-6 h-3 w-3 rounded-full bg-secondary" />
                  <p className="text-sm font-bold text-metric">{formatHebrewDay(event.date)}</p>
                  <p className="mt-1 text-sm text-on-surface-muted">{event.title}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
