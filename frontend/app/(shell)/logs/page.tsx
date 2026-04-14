import Link from "next/link";

import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyApi } from "@/lib/api";
import { formatHebrewDay } from "@/lib/utils";
import type { DailyLogRead, LogEventTag } from "@/lib/types";

const STANDALONE_FILTER = "__standalone__";

const LOG_EVENT_LABELS: Record<LogEventTag, string> = {
  fertilized: "דישון",
  repotted: "העברה לעציץ",
  treated_for_pests: "טיפול במזיקים",
  new_plant_added: "צמח חדש",
  pruned: "גיזום",
};

function planterFilterValue(planterId: number | null) {
  return planterId === null ? STANDALONE_FILTER : String(planterId);
}

function planterLabel(plant: DailyLogRead["plants"][number]) {
  return plant.planter_name ?? "ללא אדנית";
}

function readSearchParam(
  value: string | string[] | undefined,
) {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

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

function matchesActivityKind(log: DailyLogRead, kind: string) {
  if (!kind || kind === "all") {
    return true;
  }

  if (kind === "watering") {
    return log.watering_events.length > 0;
  }

  if (kind === "photos") {
    return log.photo_count > 0;
  }

  if (kind === "done") {
    return log.completion_status === "done";
  }

  if (kind === "draft") {
    return log.completion_status === "draft";
  }

  if (kind === "notes") {
    return Boolean(log.user_notes?.trim());
  }

  return true;
}

export default async function LogsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  try {
    const logs = await balconyApi.getLogs();
    const resolvedSearchParams = await searchParams;

    const planterFilter = readSearchParam(resolvedSearchParams?.planter);
    const plantFilter = readSearchParam(resolvedSearchParams?.plant);
    const kindFilter = readSearchParam(resolvedSearchParams?.kind);

    const planterOptions = Array.from(
      new Map(
        logs
          .flatMap((log) => log.plants)
          .map((plant) => [
            planterFilterValue(plant.planter_id),
            {
              id: planterFilterValue(plant.planter_id),
              name: planterLabel(plant),
            },
          ]),
      ).values(),
    ).sort((left, right) => left.id.localeCompare(right.id, "he"));

    const plantOptions = Array.from(
      new Map(
        logs
          .flatMap((log) => log.plants)
          .map((plant) => [
            plant.slug,
            {
              slug: plant.slug,
              name: plant.name_he,
              planterId: planterFilterValue(plant.planter_id),
            },
          ]),
      ).values(),
    ).sort((left, right) => left.name.localeCompare(right.name, "he"));

    const filteredLogs = logs.filter((log) => {
      const matchesPlanter = !planterFilter
        ? true
        : log.plants.some((plant) => planterFilterValue(plant.planter_id) === planterFilter);
      const matchesPlant = !plantFilter
        ? true
        : log.plants.some((plant) => plant.slug === plantFilter);

      return matchesPlanter && matchesPlant && matchesActivityKind(log, kindFilter);
    });

    const filteredWateringCount = filteredLogs.reduce(
      (total, log) => total + log.watering_events.length,
      0,
    );
    const hasActiveFilters = Boolean(planterFilter || plantFilter || kindFilter);
    const selectedPlanterName =
      planterOptions.find((option) => option.id === planterFilter)?.name ?? null;
    const selectedPlantName =
      plantOptions.find((option) => option.slug === plantFilter)?.name ?? null;
    const selectedKindLabel =
      {
        watering: "רק השקיה",
        photos: "רק עם תמונות",
        done: "הושלמו",
        draft: "טיוטות",
        notes: "עם הערות",
      }[kindFilter] ?? null;

    const summaryItems = [
      { label: "יומנים", value: filteredLogs.length.toString() },
      { label: "אירועי השקיה", value: filteredWateringCount.toString() },
      {
        label: "עדכון אחרון",
        value: filteredLogs[0] ? formatHebrewDay(filteredLogs[0].date) : "אין תוצאות",
      },
    ];

    return (
      <div className="space-y-6 md:space-y-8">
        <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
              רצף פעילות
            </p>
            <h1 className="mt-2 font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
              יומן פעילות
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-muted sm:text-base">
              רצף יומי של צילומים, השקיות ובדיקות. התצוגה כאן דחוסה יותר כדי שאפשר יהיה
              לראות את העקבות גם מהטלפון.
            </p>
          </div>
          <Button className="w-full sm:w-auto" href="/logs/new">
            <Icon name="add_photo_alternate" />
            בדיקה חדשה
          </Button>
        </section>

        <section className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
          {summaryItems.map((item) => (
            <div
              key={item.label}
              className="white-card flex min-w-[116px] flex-1 flex-col rounded-[12px] px-4 py-3.5"
            >
              <p className="font-headline text-2xl font-extrabold leading-none text-primary sm:text-3xl">
                {item.value}
              </p>
              <p className="mt-2 text-xs leading-5 text-on-surface-muted">{item.label}</p>
            </div>
          ))}
          {hasActiveFilters ? (
            <div className="assistant-wash flex min-w-[116px] flex-1 flex-col rounded-[12px] px-4 py-3.5">
              <p className="font-headline text-2xl font-extrabold leading-none text-caution sm:text-3xl">
                פעיל
              </p>
              <p className="mt-2 text-xs leading-5 text-on-surface-muted">סינון</p>
            </div>
          ) : null}
        </section>

        <section className="white-card rounded-[14px] p-4 shadow-paper sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-on-surface-muted">סינון היומן</p>
              <p className="mt-1 text-sm leading-6 text-on-surface-muted">
                בחר אדנית, צמח או סוג פעילות כדי לראות את הרצף הרלוונטי בלבד.
              </p>
            </div>
            {hasActiveFilters ? (
              <Link
                className="rounded-full bg-surface-plain px-4 py-2 text-sm font-semibold text-primary shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]"
                href="/logs"
              >
                נקה מסננים
              </Link>
            ) : null}
          </div>

          <form action="/logs" className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
            <label className="block">
              <span className="text-sm font-semibold text-on-surface-muted">אדנית</span>
              <select className="studio-field mt-3" defaultValue={planterFilter} name="planter">
                <option value="">כל האדניות</option>
                {planterOptions.map((planter) => (
                  <option key={planter.id} value={planter.id}>
                    {planter.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-on-surface-muted">צמח</span>
              <select className="studio-field mt-3" defaultValue={plantFilter} name="plant">
                <option value="">כל הצמחים</option>
                {plantOptions.map((plant) => (
                  <option key={plant.slug} value={plant.slug}>
                    {plant.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-on-surface-muted">סוג פעילות</span>
              <select className="studio-field mt-3" defaultValue={kindFilter} name="kind">
                <option value="">כל הפעילויות</option>
                <option value="watering">רק השקיה</option>
                <option value="photos">רק עם תמונות</option>
                <option value="done">רק הושלמו</option>
                <option value="draft">רק טיוטות</option>
                <option value="notes">רק עם הערות</option>
              </select>
            </label>

            <Button className="w-full self-end xl:w-auto" type="submit" variant="secondary">
              <Icon name="filter_alt" />
              סנן
            </Button>
          </form>

          {hasActiveFilters ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {selectedPlanterName ? (
                <span className="rounded-full bg-surface-plain px-3 py-1 text-xs font-semibold text-primary">
                  {selectedPlanterName}
                </span>
              ) : null}
              {selectedPlantName ? (
                <span className="rounded-full bg-surface-plain px-3 py-1 text-xs font-semibold text-primary">
                  {selectedPlantName}
                </span>
              ) : null}
              {selectedKindLabel ? (
                <span className="rounded-full bg-surface-plain px-3 py-1 text-xs font-semibold text-primary">
                  {selectedKindLabel}
                </span>
              ) : null}
            </div>
          ) : null}
        </section>

        {filteredLogs.length === 0 ? (
          <ReadState
            title={logs.length === 0 ? "אין עדיין יומנים" : "אין תוצאות למסננים"}
            description={
              logs.length === 0
                ? "אפשר להתחיל בבדיקה חדשה ולשמור צילום ראשון מול השרת."
                : "נסה לנקות או לשנות את המסננים כדי לראות עוד רשומות."
            }
            actions={
              logs.length === 0 ? (
                <Button href="/logs/new">
                  <Icon name="add_photo_alternate" />
                  פתח בדיקה חדשה
                </Button>
              ) : (
                <Button href="/logs" variant="secondary">
                  <Icon name="filter_alt_off" />
                  נקה מסננים
                </Button>
              )
            }
          />
        ) : (
          <section className="white-card rounded-[14px] p-2 shadow-paper sm:p-3">
            <div className="divide-y divide-[rgba(141,109,95,0.12)]">
              {filteredLogs.map((log, index) => {
                const photo = log.photo_urls[0] ?? null;

                return (
                  <article
                    key={log.id}
                    className="grid grid-cols-[20px_1fr] gap-3 px-2 py-3 sm:px-3"
                  >
                    <div className="relative flex justify-center">
                      <span className="mt-2 h-2.5 w-2.5 rounded-full bg-terracotta" />
                      {index < filteredLogs.length - 1 ? (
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

                          {(log.event_tags ?? []).length > 0 ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {(log.event_tags ?? []).map((tag) => (
                                <span
                                  key={`${log.id}-${tag}`}
                                  className="rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary"
                                >
                                  {LOG_EVENT_LABELS[tag] ?? tag}
                                </span>
                              ))}
                            </div>
                          ) : null}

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
