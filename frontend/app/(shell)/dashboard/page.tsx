import Link from "next/link";

import { BalconyMap } from "@/components/dashboard/balcony-map";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import {
  aiHighlights,
  attentionPlants,
  balconyMeta,
  cornerTreeTarget,
  getPlantById,
  logs,
  planters,
  wateringEvents,
} from "@/lib/mock-data";
import { formatHebrewDay, relativeDays } from "@/lib/utils";

export default function DashboardPage() {
  const cornerTree = getPlantById(cornerTreeTarget.id);
  const pendingQuestions = logs.filter((log) => log.status.includes("שאלת")).length;

  return (
    <div className="space-y-8 md:space-y-10">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-4">
          <p className="text-metric text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            {balconyMeta.subtitle}
          </p>
          <h1 className="font-headline text-4xl font-extrabold tracking-tight md:text-6xl">
            {balconyMeta.title}
          </h1>
          <p className="max-w-3xl text-lg leading-8 text-on-surface-muted">
            לוח מצב שקט למרפסת: מה דורש צילום, איפה ה-AI ממתין לשאלה, ומה מצב האדניות היום.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button href="/logs/new">
            <Icon name="photo_camera" />
            צילום חדש
          </Button>
          <Button href="/planters" variant="secondary">
            <Icon name="table_bar" />
            פתח אדניות
          </Button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="paper-soft rounded-[1.7rem] p-5">
          <p className="text-sm text-on-surface-muted">צמחים הדורשים בדיקה</p>
          <p className="mt-3 font-headline text-4xl font-extrabold text-primary">
            {attentionPlants.length}
          </p>
        </div>
        <div className="paper-soft rounded-[1.7rem] p-5">
          <p className="text-sm text-on-surface-muted">ניתוחים שממתינים לשאלה</p>
          <p className="mt-3 font-headline text-4xl font-extrabold text-primary">
            {pendingQuestions}
          </p>
        </div>
        <div className="paper-soft rounded-[1.7rem] p-5">
          <p className="text-sm text-on-surface-muted">השקיה אחרונה</p>
          <p className="mt-3 font-headline text-3xl font-extrabold text-primary">
            {formatHebrewDay(wateringEvents[0]?.date ?? new Date().toISOString())}
          </p>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <BalconyMap />
        <section className="space-y-6 rounded-[2rem] bg-surface-low p-6 shadow-paper">
          <div>
            <h2 className="font-headline text-2xl font-extrabold text-primary">דורש טיפול היום</h2>
            <p className="mt-2 text-sm leading-6 text-on-surface-muted">
              צמחים שבהם כדאי לצלם, לבדוק, או לענות לשאלת אימות.
            </p>
          </div>

          <div className="space-y-4">
            {attentionPlants.slice(0, 4).map((plant) => (
              <Link
                key={plant.id}
                className="paper-soft flex items-center justify-between rounded-[1.5rem] px-4 py-4 transition hover:-translate-y-0.5"
                href={`/plants/${plant.id}`}
              >
                <div>
                  <p className="font-semibold">{plant.nameHe}</p>
                  <p className="mt-1 text-sm text-on-surface-muted">{plant.location}</p>
                </div>
                <StatusPill status={plant.status} />
              </Link>
            ))}

            {cornerTree ? (
              <Link
                className="paper-soft flex items-center justify-between rounded-[1.5rem] px-4 py-4 transition hover:-translate-y-0.5"
                href={`/plants/${cornerTree.id}`}
              >
                <div>
                  <p className="font-semibold">{cornerTreeTarget.title}</p>
                  <p className="mt-1 text-sm text-on-surface-muted">{cornerTreeTarget.subtitle}</p>
                </div>
                <StatusPill status={cornerTree.status} />
              </Link>
            ) : null}
          </div>

          <div className="assistant-wash rounded-[1.7rem] p-5">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <p className="font-semibold text-caution">סיכום AI</p>
            </div>
            <div className="mt-4 space-y-4 text-sm leading-6 text-on-surface">
              {aiHighlights.slice(0, 3).map((item) => (
                <p key={item}>{item}</p>
              ))}
            </div>
          </div>
        </section>
      </section>

      <section className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-2xl font-extrabold text-primary">פעילות אחרונה</h2>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                העלאות אחרונות, ניתוחים ממתינים, והשקיות שבוצעו.
              </p>
            </div>
            <Button href="/logs" variant="secondary">
              <Icon name="menu_book" />
              פתח יומן
            </Button>
          </div>

          <div className="mt-6 space-y-4">
            {logs.map((log) => (
              <div key={log.id} className="paper-soft rounded-[1.6rem] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold">{log.title}</p>
                    <p className="mt-1 text-sm text-on-surface-muted">{log.summary}</p>
                  </div>
                  <p className="text-metric text-xs text-on-surface-muted">{relativeDays(log.date)}</p>
                </div>
                <p className="mt-3 text-sm font-semibold text-primary">{log.status}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-2xl font-extrabold text-primary">מצב האדניות</h2>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                מבט מהיר על הלחות, השקיה הבאה והצמחים בכל אדנית.
              </p>
            </div>
            <Button href="/planters" variant="secondary">
              <Icon name="table_bar" />
              כל האדניות
            </Button>
          </div>

          <div className="mt-6 grid gap-4">
            {planters.map((planter) => (
              <Link
                key={planter.id}
                className="paper-soft rounded-[1.6rem] p-4 transition hover:-translate-y-0.5"
                href={`/planters/${planter.id}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold">{planter.title}</p>
                    <p className="mt-1 text-sm text-on-surface-muted">{planter.summary}</p>
                  </div>
                  <Icon className="text-primary" name="arrow_back" />
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div>
                    <p className="text-sm text-on-surface-muted">לחות</p>
                    <p className="mt-1 font-semibold">{planter.moistureLabel}</p>
                  </div>
                  <div>
                    <p className="text-sm text-on-surface-muted">השקיה הבאה</p>
                    <p className="mt-1 font-semibold">{planter.nextWatering}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </section>
    </div>
  );
}
