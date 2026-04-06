import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { logs, wateringEvents } from "@/lib/mock-data";
import { formatHebrewDay } from "@/lib/utils";

export default function LogsPage() {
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
            רצף צילומים, השקיות, שאלות המשך ותיעוד היסטורי לכל שינוי משמעותי במרפסת.
          </p>
        </div>
        <Button href="/logs/new">
          <Icon name="add_photo_alternate" />
          יומן חדש
        </Button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
          <p className="text-sm text-on-surface-muted">יומנים השבוע</p>
          <p className="mt-3 font-headline text-4xl font-extrabold">{logs.length}</p>
        </div>
        <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
          <p className="text-sm text-on-surface-muted">אירועי השקיה</p>
          <p className="mt-3 font-headline text-4xl font-extrabold">{wateringEvents.length}</p>
        </div>
        <div className="rounded-[1.6rem] bg-surface-low p-5 shadow-paper">
          <p className="text-sm text-on-surface-muted">פריט אחרון</p>
          <p className="mt-3 text-lg font-semibold">{formatHebrewDay(logs[0].date)}</p>
        </div>
      </section>

      <div className="grid gap-6">
        {logs.map((log) => (
          <article
            key={log.id}
            className="grid gap-5 overflow-hidden rounded-[2rem] bg-surface-low p-5 shadow-paper md:grid-cols-[320px_1fr]"
          >
            <img alt={log.title} className="aspect-[4/3] w-full rounded-[1.6rem] object-cover" src={log.image} />
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-surface-plain px-3 py-1 text-sm text-metric text-on-surface-muted">
                  {formatHebrewDay(log.date)}
                </span>
                <span className="rounded-full bg-tertiary/10 px-3 py-1 text-sm font-semibold text-caution">
                  {log.status}
                </span>
              </div>
              <div>
                <h2 className="font-headline text-3xl font-extrabold">{log.title}</h2>
                <p className="mt-3 max-w-3xl leading-7 text-on-surface-muted">{log.summary}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                {log.plantIds.map((plantId) => (
                  <Link
                    key={`${log.id}-${plantId}`}
                    className="rounded-full bg-surface-plain px-4 py-2 text-sm font-semibold text-primary"
                    href={`/plants/${plantId}`}
                  >
                    צמח מקושר
                  </Link>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
