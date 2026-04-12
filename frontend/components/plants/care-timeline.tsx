"use client";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { formatHebrewDate } from "@/lib/utils";
import type { PlantStatusHistoryRead, WateringHistoryRead } from "@/lib/types";

type UnifiedEvent =
  | { kind: "status"; date: string; entry: PlantStatusHistoryRead }
  | { kind: "watering"; date: string; entry: WateringHistoryRead };

interface CareTimelineProps {
  timeline: PlantStatusHistoryRead[];
  wateringHistory: WateringHistoryRead[];
}

export function CareTimeline({ timeline, wateringHistory }: CareTimelineProps) {
  const events: UnifiedEvent[] = [
    ...timeline.map((e) => ({ kind: "status" as const, date: e.date, entry: e })),
    ...wateringHistory
      .filter((e) => e.watered)
      .map((e) => ({ kind: "watering" as const, date: String(e.date), entry: e })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  if (events.length === 0) {
    return <p className="text-sm text-on-surface-muted">אין עדיין אירועים</p>;
  }

  return (
    <div className="relative space-y-0">
      {events.map((event, i) => {
        let iconName: string;
        let iconBg: string;
        let summary: string;

        if (event.kind === "watering") {
          iconName = "water_drop";
          iconBg = "bg-primary/15";
          summary = "הושקה";
        } else {
          const entry = event.entry as PlantStatusHistoryRead;
          if (entry.source === "llm") {
            iconName = "auto_awesome";
            iconBg = "bg-primary/15";
            summary = entry.label ?? entry.status;
          } else if (entry.source === "upload") {
            iconName = "photo_camera";
            iconBg = "bg-outline-soft/30";
            summary = "תמונה הועלתה";
          } else {
            // manual
            iconName = "edit";
            iconBg = "bg-caution/15";
            summary = entry.note ?? entry.status;
          }
        }

        return (
          <div key={i} className="flex gap-3 pb-4">
            {/* Icon column */}
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                  iconBg,
                )}
              >
                <Icon className="text-sm" name={iconName} />
              </div>
              {i < events.length - 1 && (
                <div className="mt-1 w-px flex-1 bg-outline-soft/30" />
              )}
            </div>
            {/* Content column */}
            <div className="min-w-0 pb-1 pt-0.5">
              <p className="text-xs text-on-surface-muted">
                {formatHebrewDate(event.date + "T12:00:00")}
              </p>
              <p className="mt-0.5 text-sm font-medium text-on-surface">{summary}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
