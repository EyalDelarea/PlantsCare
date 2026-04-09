"use client";

import { Icon } from "@/components/ui/icon";
import { PhotoCard } from "@/components/import/photo-card";
import { cn, formatHebrewDate } from "@/lib/utils";
import type { DayBucketData, ImportPhotoState, PlantRead } from "@/lib/types";

interface DayBucketProps {
  bucket: DayBucketData;
  plants: PlantRead[];
  onDateChange: (oldDate: string, newDate: string) => void;
  onPlantChange: (date: string, photoId: string, plantId: number | null) => void;
  onWateringChange: (date: string, plantId: number, checked: boolean) => void;
  onNotesChange: (date: string, notes: string) => void;
}

export function DayBucket({
  bucket,
  plants,
  onDateChange,
  onPlantChange,
  onWateringChange,
  onNotesChange,
}: DayBucketProps) {
  const errorCount = bucket.photos.filter((p) => p.status === "error").length;
  const doneCount = bucket.photos.filter((p) => p.status === "done").length;

  return (
    <div className="rounded-[14px] border border-outline-soft/30 bg-surface-plain p-4 shadow-paper">
      {/* Date header */}
      <div className="mb-4 flex items-center gap-3">
        <Icon className="text-primary" name="calendar_today" />
        <input
          className="rounded-[6px] border border-outline-soft/40 bg-white px-3 py-1.5 text-sm font-semibold text-on-surface"
          type="date"
          value={bucket.date}
          onChange={(e) => onDateChange(bucket.date, e.target.value)}
        />
        <span className="text-sm text-on-surface-muted">
          {formatHebrewDate(bucket.date + "T12:00:00")}
        </span>
        {bucket.logError && (
          <span className="mr-auto text-xs font-medium text-error">{bucket.logError}</span>
        )}
        {doneCount > 0 && !bucket.logError && (
          <span className="mr-auto flex items-center gap-1 text-xs font-medium text-secondary">
            <Icon className="text-sm" name="check_circle" />
            {doneCount}/{bucket.photos.length} יובאו
          </span>
        )}
        {errorCount > 0 && (
          <span className="mr-auto text-xs font-medium text-error">
            {errorCount} שגיאות
          </span>
        )}
      </div>

      {/* Photo grid */}
      <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
        {bucket.photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            plants={plants}
            onPlantChange={(photoId, plantId) =>
              onPlantChange(bucket.date, photoId, plantId)
            }
          />
        ))}
      </div>

      {/* Watering checklist */}
      <div className="mb-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-on-surface-muted">
          הושקה היום
        </p>
        <div className="flex flex-wrap gap-2">
          {plants.map((plant) => (
            <label
              key={plant.id}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition",
                bucket.wateredPlantIds.has(plant.id)
                  ? "bg-primary/10 text-primary"
                  : "bg-surface-low text-on-surface-muted hover:bg-surface-plain hover:text-on-surface",
              )}
            >
              <input
                checked={bucket.wateredPlantIds.has(plant.id)}
                className="sr-only"
                type="checkbox"
                onChange={(e) => onWateringChange(bucket.date, plant.id, e.target.checked)}
              />
              <Icon
                className={cn(
                  "text-sm",
                  bucket.wateredPlantIds.has(plant.id) ? "fill" : "",
                )}
                name="water_drop"
              />
              {plant.name_he}
            </label>
          ))}
        </div>
      </div>

      {/* Notes */}
      <textarea
        className="w-full resize-none rounded-[8px] border border-outline-soft/30 bg-white px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-muted/60"
        placeholder="הערות ליום זה..."
        rows={2}
        value={bucket.notes}
        onChange={(e) => onNotesChange(bucket.date, e.target.value)}
      />
    </div>
  );
}
