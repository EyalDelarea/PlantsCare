import Link from "next/link";

import { BalconyMap } from "@/components/dashboard/balcony-map";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import {
  aiHighlights,
  attentionPlants,
  balconyMeta,
  galleryHighlights,
  logs,
  plants,
  wateringEvents,
} from "@/lib/mock-data";
import { formatHebrewDay, percent, relativeDays } from "@/lib/utils";

export default function DashboardPage() {
  return (
    <div className="space-y-8 md:space-y-10">
      <section className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
          Mediterranean Horticulture Studio
        </p>
        <h1 className="font-headline text-4xl font-extrabold tracking-tight md:text-6xl">
          {balconyMeta.title}
        </h1>
        <p className="max-w-3xl text-lg text-on-surface-muted">{balconyMeta.subtitle}</p>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-[1.6rem] bg-error-soft px-5 py-4 text-sm font-semibold text-error shadow-paper">
          אזהרת רעילות: חרצית לבנה וחרצית צבעונית מסומנות במערכת כרגישות לכלבים.
        </div>
        <div className="rounded-[1.6rem] bg-tertiary/12 px-5 py-4 text-sm font-semibold text-caution shadow-paper">
          מצב גל חום: שרב קצר היום אחר הצהריים. מומלץ לצלם שוב אחרי 18:00 כדי לוודא התאוששות.
        </div>
      </section>

      <section className="flex flex-wrap gap-3">
        <Button href="/logs/new">
          <Icon name="add_photo_alternate" />
          העלה תמונה
        </Button>
        <Button href="/logs/new" variant="secondary">
          <Icon name="water_drop" />
          השקיתי
        </Button>
        <Button href="/logs/new" variant="secondary">
          <Icon name="edit_note" />
          יומן יומי חדש
        </Button>
        <Button href="/compare" variant="secondary">
          <Icon name="compare" />
          השוואה
        </Button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
          <p className="text-sm text-on-surface-muted">צמחים פעילים</p>
          <p className="mt-3 font-headline text-4xl font-extrabold">{plants.length}</p>
        </div>
        <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
          <p className="text-sm text-on-surface-muted">דורשים תשומת לב</p>
          <p className="mt-3 font-headline text-4xl font-extrabold">
            {attentionPlants.length}
          </p>
        </div>
        <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
          <p className="text-sm text-on-surface-muted">אמון ממוצע בניתוחים</p>
          <p className="mt-3 font-headline text-4xl font-extrabold">
            {percent(
              attentionPlants.reduce((total, plant) => total + plant.confidence, 0) /
                attentionPlants.length,
            )}
          </p>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          <BalconyMap />

          <div className="rounded-[2rem] border border-tertiary/20 bg-tertiary/10 p-6 shadow-paper backdrop-blur md:p-8">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <h2 className="font-headline text-2xl font-extrabold text-caution">
                תובנות בינה מלאכותית
              </h2>
            </div>

            <div className="mt-5 space-y-4">
              {aiHighlights.map((item) => (
                <div key={item} className="flex gap-4">
                  <span className="mt-1 h-10 w-1 rounded-full bg-tertiary" />
                  <p className="leading-7 text-on-surface">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-8 lg:col-span-4">
          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-extrabold text-primary">
                דורשים טיפול
              </h2>
              <span className="text-sm text-on-surface-muted">{attentionPlants.length}</span>
            </div>
            <div className="mt-5 space-y-3">
              {attentionPlants.slice(0, 4).map((plant) => (
                <Link
                  key={plant.id}
                  className="flex items-center justify-between gap-4 rounded-2xl bg-surface-plain px-4 py-3 transition hover:bg-surface-high"
                  href={`/plants/${plant.id}`}
                >
                  <div>
                    <p className="font-semibold">{plant.nameHe}</p>
                    <p className="mt-1 text-sm text-on-surface-muted">{plant.location}</p>
                  </div>
                  <StatusPill status={plant.status} />
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold text-primary">
              אירועי השקיה
            </h2>
            <div className="mt-5 border-r border-outline-soft/60 pr-4">
              {wateringEvents.map((event) => (
                <div key={event.id} className="relative py-3">
                  <span className="absolute -right-[22px] top-6 h-3 w-3 rounded-full bg-secondary" />
                  <p className="text-sm font-bold text-metric">{formatHebrewDay(event.date)}</p>
                  <p className="mt-1 text-sm text-on-surface">{event.title}</p>
                  <p className="mt-1 text-sm text-on-surface-muted">{event.details}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-extrabold text-primary">
                תיעוד חזותי
              </h2>
              <Link className="text-sm font-semibold text-primary" href="/logs">
                כל היומן
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {galleryHighlights.map((item) => (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-[1.4rem] bg-surface-plain"
                >
                  <img
                    alt={item.title}
                    className="aspect-square w-full object-cover"
                    src={item.image}
                  />
                  <div className="p-3">
                    <p className="text-sm font-semibold">{item.title}</p>
                  </div>
                </div>
              ))}

              <Link
                className="flex aspect-square items-center justify-center rounded-[1.4rem] border border-dashed border-outline-soft bg-surface-plain text-primary transition hover:bg-surface-high"
                href="/logs/new"
              >
                <div className="text-center">
                  <Icon className="mx-auto text-3xl" name="add_a_photo" />
                  <p className="mt-2 text-sm font-semibold">הוסף תיעוד</p>
                </div>
              </Link>
            </div>
          </section>
        </div>
      </section>

      <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-2xl font-extrabold text-primary">
              פעילות אחרונה
            </h2>
            <p className="mt-1 text-sm text-on-surface-muted">
              תיעוד, שאלות המשך, והשקיות מהימים האחרונים
            </p>
          </div>
          <Link className="text-sm font-semibold text-primary" href="/logs">
            פתח יומן
          </Link>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {logs.map((log) => (
            <div key={log.id} className="overflow-hidden rounded-[1.6rem] bg-surface-plain">
              <img alt={log.title} className="aspect-[4/3] w-full object-cover" src={log.image} />
              <div className="space-y-2 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
                  {relativeDays(log.date)}
                </p>
                <p className="font-semibold">{log.title}</p>
                <p className="text-sm leading-6 text-on-surface-muted">{log.summary}</p>
                <p className="text-sm font-medium text-primary">{log.status}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
