import Link from "next/link";

import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyApi } from "@/lib/api";
import { formatHebrewDay } from "@/lib/utils";

function getLogStatusLabel(status: string, wateringCount: number) {
  if (wateringCount > 0) {
    return "כולל השקיה";
  }
  if (status === "done") {
    return "הושלם";
  }
  if (status === "draft") {
    return "טיוטה";
  }
  return status;
}

export default async function LogsPage() {
  try {
    const [logs, wateringEvents] = await Promise.all([
      balconyApi.getLogs(),
      balconyApi.getWateringEvents(),
    ]);

    return (
      <div className="space-y-8">
        <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
              Activity Log
            </p>
            <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
              יומן פעילות
            </h1>
            <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
              רצף צילומים, השקיות ותיעוד בדיקות כפי שנשמרים כרגע ב-backend.
            </p>
          </div>
          <Button href="/logs/new">
            <Icon name="add_photo_alternate" />
            יומן חדש
          </Button>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
            <p className="text-sm text-on-surface-muted">יומנים זמינים</p>
            <p className="mt-3 font-headline text-4xl font-extrabold">{logs.length}</p>
          </div>
          <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
            <p className="text-sm text-on-surface-muted">אירועי השקיה</p>
            <p className="mt-3 font-headline text-4xl font-extrabold">{wateringEvents.length}</p>
          </div>
          <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
            <p className="text-sm text-on-surface-muted">פריט אחרון</p>
            <p className="mt-3 text-lg font-semibold">
              {logs[0] ? formatHebrewDay(logs[0].date) : "אין עדיין יומנים"}
            </p>
          </div>
        </section>

        {logs.length === 0 ? (
          <ReadState
            title="אין עדיין יומנים"
            description="אפשר להתחיל ביומן חדש ולשמור בדיקה ראשונה מול השרת."
            actions={
              <Button href="/logs/new">
                <Icon name="add_photo_alternate" />
                פתח יומן חדש
              </Button>
            }
          />
        ) : (
          <div className="grid gap-6">
            {logs.map((log) => {
              const photo = log.photo_urls[0] ?? null;

              return (
                <article
                  key={log.id}
                  className="grid gap-5 overflow-hidden rounded-[2rem] bg-surface-low p-5 shadow-paper md:grid-cols-[320px_1fr]"
                >
                  {photo ? (
                    <img
                      alt={log.summary ?? `יומן ${log.id}`}
                      className="aspect-[4/3] w-full rounded-[1.6rem] object-cover"
                      src={photo}
                    />
                  ) : (
                    <div className="aspect-[4/3] w-full rounded-[1.6rem] bg-surface-plain" />
                  )}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="rounded-full bg-surface-plain px-3 py-1 text-sm text-metric text-on-surface-muted">
                        {formatHebrewDay(log.date)}
                      </span>
                      <span className="rounded-full bg-tertiary/10 px-3 py-1 text-sm font-semibold text-caution">
                        {getLogStatusLabel(log.completion_status, log.watering_events.length)}
                      </span>
                    </div>
                    <div>
                      <h2 className="font-headline text-3xl font-extrabold">
                        {log.summary ?? "בדיקה ללא כותרת"}
                      </h2>
                      <p className="mt-3 max-w-3xl leading-7 text-on-surface-muted">
                        {log.user_notes ?? "אין הערות נוספות ביומן הזה."}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {log.plants.map((plant) => (
                        <Link
                          key={`${log.id}-${plant.id}`}
                          className="rounded-full bg-surface-plain px-4 py-2 text-sm font-semibold text-primary"
                          href={`/plants/${plant.slug}`}
                        >
                          {plant.name_he}
                        </Link>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-6 text-sm text-on-surface-muted">
                      <span>{log.photo_count} תמונות</span>
                      <span>{log.watering_events.length} אירועי השקיה</span>
                      {log.temperature_c !== null ? <span>{log.temperature_c}°C</span> : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לטעון את היומן.";

    return (
      <ReadState
        title="לא הצלחנו לטעון את היומן"
        description={message}
      />
    );
  }
}
