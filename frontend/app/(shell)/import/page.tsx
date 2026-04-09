"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ActivePlantBadge } from "@/components/import/active-plant-badge";
import { DropZone } from "@/components/import/drop-zone";
import { DayBucket } from "@/components/import/day-bucket";
import { PlantSetupSection } from "@/components/import/plant-setup-section";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyApi, importApi } from "@/lib/api";
import { readAndGroupFiles } from "@/lib/exif";
import type { DayBucketData, ImportPhotoState, PlantRead } from "@/lib/types";

function makeId() {
  return Math.random().toString(36).slice(2);
}

interface ActiveAssignment {
  date: string;
  plantId: number;
}

export default function ImportPage() {
  const [plants, setPlants] = useState<PlantRead[]>([]);
  const [buckets, setBuckets] = useState<DayBucketData[]>([]);
  const [activeAssignment, setActiveAssignment] = useState<ActiveAssignment | null>(null);
  const [importing, setImporting] = useState(false);
  const [queueAnalysis, setQueueAnalysis] = useState(false);
  const [summary, setSummary] = useState<{ ok: number; fail: number; analysisQueued?: number } | null>(null);
  const previewUrls = useRef<string[]>([]);

  useEffect(() => {
    balconyApi.getPlants().then(setPlants);
  }, []);

  // Cleanup object URLs on unmount
  useEffect(() => {
    const urls = previewUrls;
    return () => {
      for (const url of urls.current) URL.revokeObjectURL(url);
    };
  }, []);

  const handleFiles = useCallback(async (files: File[]) => {
    const grouped = await readAndGroupFiles(files);
    setBuckets((prev) => {
      const next = [...prev];
      for (const group of grouped) {
        const existing = next.find((b) => b.date === group.date);
        const newPhotos: ImportPhotoState[] = group.files.map(({ file }) => {
          const url = URL.createObjectURL(file);
          previewUrls.current.push(url);
          return {
            id: makeId(),
            file,
            previewUrl: url,
            plantId: null,
            status: "idle",
            errorMessage: null,
            photoEntryId: null,
          };
        });
        if (existing) {
          existing.photos = [...existing.photos, ...newPhotos];
        } else {
          next.push({
            date: group.date,
            photos: newPhotos,
            wateredPlantIds: new Set(),
            notes: "",
            logId: null,
            logError: null,
          });
        }
      }
      return next.sort((a, b) => (a.date < b.date ? 1 : -1));
    });
  }, []);

  function updateBucket(date: string, update: Partial<DayBucketData>) {
    setBuckets((prev) =>
      prev.map((b) => (b.date === date ? { ...b, ...update } : b)),
    );
  }

  function handleDateChange(oldDate: string, newDate: string) {
    if (!newDate || oldDate === newDate) return;
    setBuckets((prev) =>
      prev.map((b) => (b.date === oldDate ? { ...b, date: newDate } : b)),
    );
    setActiveAssignment((prev) =>
      prev?.date === oldDate ? { ...prev, date: newDate } : prev,
    );
  }

  function handleActivePlantChange(date: string, plantId: number | null) {
    setActiveAssignment((prev) => {
      if (plantId === null) return null;
      if (prev?.date === date && prev.plantId === plantId) return null;
      return { date, plantId };
    });
  }

  function handlePlantChange(date: string, photoId: string, plantId: number | null) {
    setBuckets((prev) =>
      prev.map((b) =>
        b.date === date
          ? {
              ...b,
              photos: b.photos.map((p) =>
                p.id === photoId ? { ...p, plantId } : p,
              ),
            }
          : b,
      ),
    );
  }

  function handleWateringChange(date: string, plantId: number, checked: boolean) {
    setBuckets((prev) =>
      prev.map((b) => {
        if (b.date !== date) return b;
        const next = new Set(b.wateredPlantIds);
        if (checked) next.add(plantId);
        else next.delete(plantId);
        return { ...b, wateredPlantIds: next };
      }),
    );
  }

  function handleNotesChange(date: string, notes: string) {
    updateBucket(date, { notes });
  }

  function handleAddWateringDay() {
    const today = (() => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    })();
    setBuckets((prev) => {
      if (prev.some((b) => b.date === today)) return prev;
      const next: typeof prev = [
        { date: today, photos: [], wateredPlantIds: new Set(), notes: "", logId: null, logError: null },
        ...prev,
      ];
      return next.sort((a, b) => (a.date < b.date ? 1 : -1));
    });
  }

  function updatePhotoStatus(
    date: string,
    photoId: string,
    status: ImportPhotoState["status"],
    extras: Partial<ImportPhotoState> = {},
  ) {
    setBuckets((prev) =>
      prev.map((b) =>
        b.date === date
          ? {
              ...b,
              photos: b.photos.map((p) =>
                p.id === photoId ? { ...p, status, ...extras } : p,
              ),
            }
          : b,
      ),
    );
  }

  async function handleImport() {
    setImporting(true);
    setSummary(null);
    let totalOk = 0;
    let totalFail = 0;

    for (const bucket of buckets) {
      const photosToUpload = bucket.photos.filter(
        (p) => p.status !== "done" && p.plantId !== null,
      );
      const hasWatering = bucket.wateredPlantIds.size > 0;

      // Skip buckets with nothing to do
      if (photosToUpload.length === 0 && !hasWatering) continue;

      // Collect all unique plant IDs for this day's log
      const plantIds = [
        ...new Set([
          ...photosToUpload.map((p) => p.plantId as number),
          ...bucket.wateredPlantIds,
        ]),
      ];

      // Create the daily log for this day
      let logId = bucket.logId;
      if (!logId) {
        try {
          const log = await importApi.createLog(bucket.date, bucket.notes, plantIds);
          logId = log.id;
          updateBucket(bucket.date, { logId: log.id, logError: null });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "שגיאה ביצירת יומן";
          updateBucket(bucket.date, { logError: msg });
          totalFail += photosToUpload.length;
          for (const p of photosToUpload) {
            updatePhotoStatus(bucket.date, p.id, "error", { errorMessage: msg });
          }
          continue;
        }
      }

      // Upload photos (max 3 concurrent)
      const CONCURRENCY = 3;
      for (let i = 0; i < photosToUpload.length; i += CONCURRENCY) {
        const batch = photosToUpload.slice(i, i + CONCURRENCY);
        await Promise.all(
          batch.map(async (photo) => {
            updatePhotoStatus(bucket.date, photo.id, "uploading");
            try {
              const [entry] = await importApi.uploadPhoto(
                photo.file,
                photo.plantId as number,
                bucket.date,
                logId as number,
                false,  // don't auto-trigger analysis during bulk import
              );
              updatePhotoStatus(bucket.date, photo.id, "done", {
                photoEntryId: entry.id,
              });
              totalOk++;
            } catch (err) {
              const msg = err instanceof Error ? err.message : "שגיאת העלאה";
              updatePhotoStatus(bucket.date, photo.id, "error", { errorMessage: msg });
              totalFail++;
            }
          }),
        );
      }

      // Create watering events
      for (const plantId of bucket.wateredPlantIds) {
        try {
          await importApi.createWateringEvent(plantId, bucket.date, logId as number);
        } catch {
          // Non-fatal: watering events are best-effort
        }
      }
    }

    setSummary({ ok: totalOk, fail: totalFail });

    if (queueAnalysis && totalOk > 0) {
      // Collect unique (plant_id, log_id) pairs from done photos
      const analysisItems: Array<{ plant_id: number; log_id: number | null }> = [];
      const seen = new Set<string>();
      for (const bucket of buckets) {
        for (const photo of bucket.photos) {
          if (photo.status === "done" && photo.plantId !== null) {
            const logId = bucket.logId;
            const key = `${photo.plantId}-${logId}`;
            if (!seen.has(key)) {
              seen.add(key);
              analysisItems.push({ plant_id: photo.plantId, log_id: logId ?? null });
            }
          }
        }
      }
      if (analysisItems.length > 0) {
        try {
          await importApi.queueBatchAnalysis(analysisItems, 30);
          setSummary((prev) => prev ? { ...prev, analysisQueued: analysisItems.length } : prev);
        } catch {
          // non-fatal
        }
      }
    }

    setImporting(false);
  }

  const totalPhotos = buckets.reduce((n, b) => n + b.photos.length, 0);
  const readyPhotos = buckets.reduce(
    (n, b) => n + b.photos.filter((p) => p.plantId !== null && p.status === "idle").length,
    0,
  );
  const activePlant = plants.find((plant) => plant.id === activeAssignment?.plantId) ?? null;
  const readyBuckets = buckets.filter(
    (b) =>
      b.photos.some((p) => p.plantId !== null && p.status === "idle") ||
      b.wateredPlantIds.size > 0,
  ).length;

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Page header */}
      <section className="space-y-2">
        <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
          כלי פיתוח
        </p>
        <h1 className="font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
          ייבוא תמונות היסטוריות
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-on-surface-muted">
          העלה תמונות מהימים האחרונים, שייך כל תמונה לצמח, סמן השקיות — וייבא הכל לשרת בלחיצה אחת.
        </p>
      </section>

      {/* Section A: Plant setup */}
      {plants.length > 0 && <PlantSetupSection plants={plants} />}

      {/* Section B: Drop zone */}
      <DropZone disabled={importing} onFiles={handleFiles} />

      {/* Add watering-only day */}
      <div className="flex justify-end">
        <Button disabled={importing} variant="secondary" onClick={handleAddWateringDay}>
          <Icon name="water_drop" />
          הוסף יום השקיה ללא תמונות
        </Button>
      </div>

      {/* Day buckets */}
      {buckets.length > 0 && (
        <div className="space-y-4">
          {buckets.map((bucket) => (
            <DayBucket
              key={bucket.date}
              activePlantId={activeAssignment?.date === bucket.date ? activeAssignment.plantId : null}
              bucket={bucket}
              plants={plants}
              onActivePlantChange={(plantId) => handleActivePlantChange(bucket.date, plantId)}
              onDateChange={handleDateChange}
              onNotesChange={handleNotesChange}
              onPlantChange={handlePlantChange}
              onWateringChange={handleWateringChange}
            />
          ))}
        </div>
      )}

      {activePlant && (
        <ActivePlantBadge
          plantName={activePlant.name_he}
          onDismiss={() => setActiveAssignment(null)}
        />
      )}

      {/* Bottom action bar */}
      {(totalPhotos > 0 || readyBuckets > 0) && (
        <div className="sticky bottom-0 z-20 flex items-center justify-between gap-4 rounded-[14px] border border-outline-soft/30 bg-white p-4 shadow-paper">
          <div className="flex items-center gap-4">
            <span className="text-sm text-on-surface-muted">
              {readyPhotos > 0
                ? `${readyPhotos} מתוך ${totalPhotos} תמונות מוכנות`
                : `${readyBuckets} ימים עם נתוני השקיה`}
            </span>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-on-surface-muted">
              <input
                checked={queueAnalysis}
                className="h-4 w-4 accent-primary"
                type="checkbox"
                onChange={(e) => setQueueAnalysis(e.target.checked)}
              />
              תור לניתוח AI לאחר ייבוא
            </label>
          </div>

          <Button disabled={importing || (readyPhotos === 0 && readyBuckets === 0)} onClick={handleImport}>
            {importing ? (
              <>
                <Icon className="animate-spin text-sm" name="progress_activity" />
                מייבא...
              </>
            ) : (
              <>
                <Icon className="text-sm" name="upload" />
                ייבא
              </>
            )}
          </Button>
        </div>
      )}

      {/* Summary banner */}
      {summary && (
        <div
          className={`rounded-[12px] p-4 text-sm font-medium ${
            summary.fail === 0
              ? "bg-secondary/10 text-secondary"
              : "bg-caution/10 text-caution"
          }`}
        >
          {summary.fail === 0
            ? `✓ ${summary.ok} תמונות יובאו בהצלחה${summary.analysisQueued ? ` · ${summary.analysisQueued} ניתוחות עומדים בתור` : ""}`
            : `${summary.ok} תמונות יובאו בהצלחה, ${summary.fail} נכשלו — ניתן לנסות שוב${summary.analysisQueued ? ` · ${summary.analysisQueued} ניתוחות עומדים בתור` : ""}`}
        </div>
      )}
    </div>
  );
}
