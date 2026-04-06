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
      <div className="space-y-6">
        <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-primary">
              Activity Log
            </p>
            <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
              יומן פעילות
            </h1>
            <p className="mt-3 max-w-3xl text-base leading-7 text-on-surface-muted md:text-lg">
              רצף יומי של צילומים, השקיות ובדיקות. התצוגה כאן דחוסה יותר כדי שאפשר יהיה
              לראות את העקבות גם מהטלפון.
            </p>
          </div>
          <Button href="/logs/new">
            <Icon name="add_photo_alternate" />
            בדיקה חדשה
          </Button>
        </section>

        <section className="flex flex-wrap gap-3">
          <div className="rounded-full bg-surface-low px-4 py-2 text-sm font-semibold shadow-paper">
            {logs.length} יומנים
          </div>
          <div className="rounded-full bg-surface-low px-4 py-2 text-sm font-semibold shadow-paper">
            {wateringEvents.length} אירועי השקיה
          </div>
          <div className="rounded-full bg-surface-low px-4 py-2 text-sm font-semibold shadow-paper">
            {logs[0] ? `עדכון אחרון: ${formatHebrewDay(logs[0].date)}` : "אין עדיין יומנים"}
          </div>
        </section>

        {logs.length === 0 ? (
          <ReadState
            title="אין עדיין יומנים"
            description="אפשר להתחיל בבדיקה חדשה ולשמור צילום ראשון מול השרת."
            actions={
              <Button href="/logs/new">
                <Icon name="add_photo_alternate" />
                פתח בדיקה חדשה
              </Button>
            }
          />
        ) : (
          <section className="rounded-[1.6rem] bg-surface-low p-2 shadow-paper sm:p-3">
            <div className="divide-y divide-[rgba(141,109,95,0.12)]">
              {logs.map((log, index) => {
                const photo = log.photo_urls[0] ?? null;

                return (
                  <article
                    key={log.id}
                    className="grid grid-cols-[20px_1fr] gap-3 px-2 py-3 sm:px-3"
                  >
                    <div className="relative flex justify-center">
                      <span className="mt-2 h-2.5 w-2.5 rounded-full bg-terracotta" />
                      {index < logs.length - 1 ? (
                        <span className="absolute bottom-[-22px] top-5 w-px bg-[rgba(141,109,95,0.2)]" />
                      ) : null}
                    </div>

                    <div className="min-w-0 rounded-[1.25rem] bg-surface p-3 shadow-[inset_0_0_0_1px_rgba(225,191,180,0.22)] sm:p-4">
                      <div className="grid grid-cols-[72px_1fr] gap-3 sm:grid-cols-[88px_1fr]">
                        <div className="overflow-hidden rounded-[1rem] bg-surface-plain">
                          {photo ? (
                            <img
                              alt={log.summary ?? `יומן ${log.id}`}
                              className="aspect-square w-full object-cover"
                              src={photo}
                            />
                          ) : (
                            <div className="flex aspect-square items-center justify-center bg-surface-plain text-on-surface-muted">
                              <Icon name="photo" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-surface-low px-3 py-1 text-xs font-semibold text-on-surface-muted">
                              {formatHebrewDay(log.date)}
                            </span>
                            <span className="rounded-full bg-tertiary/10 px-3 py-1 text-xs font-semibold text-caution">
                              {getLogStatusLabel(log.completion_status, log.watering_events.length)}
                            </span>
                          </div>

                          <h2 className="mt-3 line-clamp-2 text-lg font-extrabold tracking-tight text-on-surface sm:text-xl">
                            {log.summary ?? "בדיקה ללא כותרת"}
                          </h2>

                          <p className="mt-2 line-clamp-2 text-sm leading-6 text-on-surface-muted">
                            {log.user_notes ?? "אין הערות נוספות ביומן הזה."}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-2">
                            {log.plants.map((plant) => (
                              <Link
                                key={`${log.id}-${plant.id}`}
                                className="rounded-full bg-surface-low px-3 py-1 text-xs font-semibold text-primary"
                                href={`/plants/${plant.slug}`}
                              >
                                {plant.name_he}
                              </Link>
                            ))}
                          </div>

                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-on-surface-muted sm:text-sm">
                            <span>{log.photo_count} תמונות</span>
                            <span>{log.watering_events.length} השקיות</span>
                            {log.temperature_c !== null ? <span>{log.temperature_c}°C</span> : null}
                            <span>יומן #{log.id}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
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
