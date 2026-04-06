"use client";

import { useEffect, useRef, useState } from "react";

import { PhotoCaptureActions } from "@/components/ui/photo-capture-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import { getPlantInspectionSteps } from "@/lib/inspection";
import {
  buildPlantPhotoReview,
  type PlantPhotoReview,
} from "@/lib/photo-review";
import type {
  DailyLogRead,
  HealthStatus,
  PhotoEntryRead,
  PlantDetailRead,
  PlantRead,
  PlanterRead,
} from "@/lib/types";
import { cn, formatHebrewDay } from "@/lib/utils";

interface NewLogFlowProps {
  initialPlantDetail: PlantDetailRead | null;
  initialPlantSlug?: string;
  initialPlanterId?: string;
  planters: PlanterRead[];
  plants: PlantRead[];
}

interface PendingPhoto {
  file: File;
  id: string;
  previewUrl: string;
  source: "camera" | "gallery";
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getPlanterPlants(plants: PlantRead[], planterId: string) {
  return plants.filter((plant) => String(plant.planter_id) === planterId);
}

function getNextPlant(planterPlants: PlantRead[], currentSlug: string) {
  const currentIndex = planterPlants.findIndex((plant) => plant.slug === currentSlug);
  if (currentIndex === -1) return null;
  return planterPlants[currentIndex + 1] ?? null;
}

function releasePendingPhotos(photos: PendingPhoto[]) {
  photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
}

function mergePhotos(existing: PhotoEntryRead[], incoming: PhotoEntryRead[]) {
  const byId = new Map<number, PhotoEntryRead>();
  [...existing, ...incoming].forEach((photo) => {
    byId.set(photo.id, photo);
  });
  return Array.from(byId.values()).sort(
    (left, right) =>
      new Date(right.uploaded_at).getTime() - new Date(left.uploaded_at).getTime(),
  );
}

export function NewLogFlow({
  initialPlantDetail,
  initialPlantSlug,
  initialPlanterId,
  planters,
  plants,
}: NewLogFlowProps) {
  const [selectedPlanterId, setSelectedPlanterId] = useState(
    initialPlanterId ?? String(planters[0]?.id ?? ""),
  );
  const [selectedPlantSlug, setSelectedPlantSlug] = useState(initialPlantSlug ?? "");
  const [plantDetail, setPlantDetail] = useState<PlantDetailRead | null>(initialPlantDetail);
  const [notes, setNotes] = useState("");
  const [verificationAnswer, setVerificationAnswer] = useState("");
  const [watered, setWatered] = useState(false);
  const [untilRunoff, setUntilRunoff] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [savedPhotos, setSavedPhotos] = useState<PhotoEntryRead[]>([]);
  const [draftLog, setDraftLog] = useState<DailyLogRead | null>(null);
  const [review, setReview] = useState<PlantPhotoReview | null>(null);
  const [plantLogCount, setPlantLogCount] = useState(0);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [flowMessage, setFlowMessage] = useState<string | null>(null);
  const [savedLog, setSavedLog] = useState<DailyLogRead | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const pendingPhotosRef = useRef<PendingPhoto[]>([]);

  const planterPlants = getPlanterPlants(plants, selectedPlanterId);
  const selectedPlanter =
    planters.find((planter) => String(planter.id) === selectedPlanterId) ?? null;
  const selectedPlant =
    planterPlants.find((plant) => plant.slug === selectedPlantSlug) ?? null;
  const nextPlant = getNextPlant(planterPlants, selectedPlantSlug);

  useEffect(() => {
    pendingPhotosRef.current = pendingPhotos;
  }, [pendingPhotos]);

  useEffect(() => {
    return () => {
      releasePendingPhotos(pendingPhotosRef.current);
    };
  }, []);

  useEffect(() => {
    if (!selectedPlanterId && planters[0]) {
      setSelectedPlanterId(String(planters[0].id));
    }
  }, [planters, selectedPlanterId]);

  useEffect(() => {
    if (planterPlants.length === 0) {
      if (selectedPlantSlug !== "") {
        setSelectedPlantSlug("");
      }
      return;
    }

    const exists = planterPlants.some((plant) => plant.slug === selectedPlantSlug);
    if (!exists) {
      setSelectedPlantSlug(planterPlants[0].slug);
    }
  }, [planterPlants, selectedPlantSlug]);

  useEffect(() => {
    if (!selectedPlantSlug) {
      setPlantDetail(null);
      return;
    }

    if (initialPlantDetail?.slug === selectedPlantSlug) {
      setPlantDetail(initialPlantDetail);
      setDetailError(null);
      return;
    }

    let cancelled = false;
    setDetailError(null);

    balconyApi
      .getPlant(selectedPlantSlug)
      .then((response) => {
        if (!cancelled) {
          setPlantDetail(response);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setDetailError(error instanceof Error ? error.message : "לא הצלחנו לטעון את הצמח.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialPlantDetail, selectedPlantSlug]);

  useEffect(() => {
    if (!plantDetail) {
      setNotes("");
      return;
    }

    setNotes(
      `בדיקה חדשה עבור ${plantDetail.name_he}. אני רוצה לוודא אם צריך עוד צילום או אימות לפני שממשיכים.`,
    );
  }, [plantDetail]);

  useEffect(() => {
    setDraftLog(null);
    setSavedPhotos([]);
    setReview(null);
    setPlantLogCount(0);
    setVerificationAnswer("");
    setWatered(false);
    setUntilRunoff(false);
    setSavedLog(null);
    setFlowError(null);
    setDetailError(null);
    setPendingPhotos((current) => {
      releasePendingPhotos(current);
      return [];
    });
  }, [selectedPlanterId, selectedPlantSlug]);

  const inspectionSteps = plantDetail
    ? getPlantInspectionSteps({
        ...plantDetail,
        issues: plantDetail.issues,
        planter: plantDetail.planter,
        follow_up_questions: plantDetail.follow_up_questions,
      })
    : [];

  function addPendingPhotos(files: File[], source: "camera" | "gallery") {
    if (files.length === 0) {
      return;
    }

    const nextPhotos = files.map((file) => ({
      file,
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      previewUrl: URL.createObjectURL(file),
      source,
    }));

    setPendingPhotos((current) => [...current, ...nextPhotos]);
    setFlowError(null);
    setFlowMessage(null);
    setSavedLog(null);
  }

  function removePendingPhoto(id: string) {
    setPendingPhotos((current) => {
      const target = current.find((photo) => photo.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return current.filter((photo) => photo.id !== id);
    });
  }

  async function ensureDraftLog() {
    if (!plantDetail || !selectedPlant) {
      throw new Error("צריך לבחור צמח לפני יצירת טיוטה.");
    }

    if (draftLog) {
      return draftLog;
    }

    const created = await balconyApi.createLog({
      date: todayIsoDate(),
      summary: `בדיקת צילום עבור ${plantDetail.name_he}`,
      user_notes: notes.trim() || null,
      completion_status: "draft",
      plant_ids: [selectedPlant.id],
    });
    setDraftLog(created);
    return created;
  }

  async function handleReview() {
    if (!plantDetail || !selectedPlant || !selectedPlanter) {
      setFlowError("צריך לבחור אדנית וצמח לפני בדיקת התמונות.");
      return;
    }

    if (pendingPhotos.length === 0) {
      setFlowError("צריך לצרף לפחות תמונה אחת לפני שמבקשים בדיקה.");
      return;
    }

    setFlowError(null);
    setFlowMessage(null);
    setIsReviewing(true);

    try {
      const log = await ensureDraftLog();
      const uploaded = await balconyApi.uploadPhotos({
        capture_date: todayIsoDate(),
        daily_log_id: log.id,
        files: pendingPhotos.map((photo) => photo.file),
        plant_id: plantDetail.id,
        planter_id: selectedPlanter.id,
        view_type: pendingPhotos.length > 1 ? "multi" : "review",
      });

      const [freshPlant, logs, freshLog] = await Promise.all([
        balconyApi.getPlant(selectedPlant.slug),
        balconyApi.getLogs(),
        balconyApi.getLog(log.id),
      ]);

      const mergedPhotos = mergePhotos(savedPhotos, uploaded);
      const logsForPlant = logs.filter((item) =>
        item.plants.some((plant) => plant.slug === selectedPlant.slug),
      ).length;

      setPlantDetail(freshPlant);
      setDraftLog(freshLog);
      setSavedPhotos(mergedPhotos);
      setPlantLogCount(logsForPlant);
      setReview(
        buildPlantPhotoReview({
          plant: freshPlant,
          savedPhotoCount: mergedPhotos.length,
          plantLogCount: logsForPlant,
        }),
      );
      setPendingPhotos((current) => {
        releasePendingPhotos(current);
        return [];
      });
      setFlowMessage(
        uploaded.length > 1
          ? `${uploaded.length} תמונות נשמרו לשרת ונקשרו לבדיקה הזו.`
          : "התמונה נשמרה לשרת ונקשרה לבדיקה הזו.",
      );
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : "לא הצלחנו לבדוק את התמונות.");
    } finally {
      setIsReviewing(false);
    }
  }

  async function handleContinue() {
    if (!plantDetail || !selectedPlant || !selectedPlanter) {
      setFlowError("צריך לבחור צמח לפני שמסיימים את הבדיקה.");
      return;
    }

    if (!draftLog) {
      setFlowError("צריך לשמור לפחות תמונה אחת לשרת לפני שממשיכים.");
      return;
    }

    if (!review?.readyToContinue) {
      setFlowError("לפני המעבר לצמח הבא צריך להשלים את מה שחסר בבדיקת ההמשך.");
      return;
    }

    setFlowError(null);
    setFlowMessage(null);
    setIsFinalizing(true);

    try {
      const updatedLog = await balconyApi.updateLog(draftLog.id, {
        date: todayIsoDate(),
        summary: `בדיקה חדשה עבור ${plantDetail.name_he}`,
        user_notes: [
          notes.trim(),
          verificationAnswer.trim() ? `אימות: ${verificationAnswer.trim()}` : null,
        ]
          .filter(Boolean)
          .join("\n"),
        completion_status: "done",
        plant_ids: [selectedPlant.id],
      });

      if (watered) {
        await balconyApi.createWateringEvent({
          date: todayIsoDate(),
          plant_id: plantDetail.id,
          planter_id: selectedPlanter.id,
          daily_log_id: updatedLog.id,
          watered: true,
          until_runoff: untilRunoff,
          notes: notes.trim() || `השקיה עודכנה מתוך בדיקה עבור ${plantDetail.name_he}`,
        });
      }

      setSavedLog(updatedLog);

      if (nextPlant) {
        setFlowMessage(`הבדיקה נשמרה. עוברים עכשיו אל ${nextPlant.name_he}.`);
        setSelectedPlantSlug(nextPlant.slug);
      } else {
        setFlowMessage("הבדיקה נשמרה. סיימת את כל הצמחים באדנית הזו.");
      }
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : "לא הצלחנו לסיים את הבדיקה.");
    } finally {
      setIsFinalizing(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 md:space-y-6">
      <section className="space-y-3">
        <p className="text-metric text-xs font-semibold uppercase tracking-[0.24em] text-primary sm:text-sm">
          {selectedPlanter?.name ?? "בחר אדנית"} · {selectedPlant?.name_he ?? "בחר צמח"}
        </p>
        <h1 className="font-headline text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
          בדיקה חדשה לצמח
        </h1>
        <p className="max-w-3xl text-base leading-7 text-on-surface-muted">
          בוחרים אדנית, בוחרים צמח, שומרים תמונות אמיתיות לשרת, מקבלים בדיקת המשך, ואז
          ממשיכים לצמח הבא.
        </p>
      </section>

      {flowMessage ? (
        <section className="rounded-[1.5rem] border border-secondary/20 bg-secondary/10 px-4 py-3 text-sm font-semibold text-secondary">
          {flowMessage}
        </section>
      ) : null}

      {flowError ? (
        <section className="rounded-[1.5rem] border border-caution/25 bg-caution/10 px-4 py-3 text-sm font-semibold text-caution">
          {flowError}
        </section>
      ) : null}

      <section className="rounded-[1.6rem] bg-surface-low p-4 shadow-paper md:p-5">
        <p className="text-sm font-semibold text-on-surface-muted">1. בחר אדנית</p>
        <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-1">
          {planters.map((planter) => (
            <button
              key={planter.id}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition",
                String(planter.id) === selectedPlanterId
                  ? "bg-terracotta text-white shadow-paper"
                  : "bg-surface-plain text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]",
              )}
              onClick={() => setSelectedPlanterId(String(planter.id))}
              type="button"
            >
              {planter.name}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-[1.6rem] bg-surface-low p-4 shadow-paper md:p-5">
        <p className="text-sm font-semibold text-on-surface-muted">2. בחר צמח</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {planterPlants.map((plant) => (
            <button
              key={plant.slug}
              className={cn(
                "rounded-[1.25rem] p-4 text-right transition",
                plant.slug === selectedPlantSlug
                  ? "bg-terracotta text-white shadow-paper"
                  : "bg-surface-plain text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]",
              )}
              onClick={() => setSelectedPlantSlug(plant.slug)}
              type="button"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{plant.name_he}</p>
                  <p
                    className={cn(
                      "mt-1 text-sm",
                      plant.slug === selectedPlantSlug ? "text-white/80" : "text-on-surface-muted",
                    )}
                  >
                    {plant.location}
                  </p>
                </div>
                <StatusPill
                  className={cn(plant.slug === selectedPlantSlug && "text-white")}
                  status={plant.status as HealthStatus}
                />
              </div>
            </button>
          ))}
        </div>
        {detailError ? <p className="mt-4 text-sm font-semibold text-caution">{detailError}</p> : null}
      </section>

      <section className="rounded-[1.6rem] bg-surface-low p-4 shadow-paper md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-on-surface-muted">3. הוסף תמונות</p>
            <h2 className="mt-2 font-headline text-xl font-extrabold md:text-2xl">
              שמירה אמיתית לשרת
            </h2>
            <p className="mt-2 text-sm leading-6 text-on-surface-muted">
              כל צילום נשמר ל-backend ומיד זמין להיסטוריה, להשוואה, ולהמשך ניתוח.
            </p>
          </div>
          {selectedPlant ? (
            <div className="rounded-[1.2rem] bg-surface-plain px-4 py-3 text-sm shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]">
              <p className="font-semibold">{selectedPlant.name_he}</p>
              <p className="mt-1 text-on-surface-muted">{selectedPlanter?.name}</p>
            </div>
          ) : null}
        </div>

        <div className="mt-5 rounded-[1.4rem] bg-surface p-4">
          <PhotoCaptureActions
            cameraLabel="צלם עכשיו"
            className="w-full"
            galleryLabel="בחר מהגלריה"
            helperText="בטלפון אפשר לצלם שוב ושוב. כל צילום חדש יצטרף לבדיקה של אותו צמח."
            onSelect={addPendingPhotos}
          />
        </div>

        {pendingPhotos.length > 0 ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">תמונות שממתינות לבדיקה</p>
              <span className="text-sm text-on-surface-muted">{pendingPhotos.length} נבחרו</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pendingPhotos.map((photo) => (
                <div key={photo.id} className="overflow-hidden rounded-[1.25rem] bg-surface-plain">
                  <img
                    alt={photo.file.name}
                    className="aspect-square w-full object-cover"
                    src={photo.previewUrl}
                  />
                  <div className="space-y-2 p-3">
                    <p className="line-clamp-2 text-sm font-semibold">{photo.file.name}</p>
                    <p className="text-xs text-on-surface-muted">
                      {photo.source === "camera" ? "מצלמה" : "גלריה"}
                    </p>
                    <Button className="w-full" onClick={() => removePendingPhoto(photo.id)} variant="secondary">
                      הסר
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {savedPhotos.length > 0 ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">נשמר כבר לשרת</p>
              <span className="text-sm text-on-surface-muted">{savedPhotos.length} תמונות</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {savedPhotos.map((photo) => (
                <div key={photo.id} className="overflow-hidden rounded-[1.25rem] bg-surface-plain">
                  {photo.thumbnail_url || photo.image_url ? (
                    <img
                      alt={`צילום ${photo.id}`}
                      className="aspect-square w-full object-cover"
                      src={photo.thumbnail_url ?? photo.image_url ?? ""}
                    />
                  ) : (
                    <div className="aspect-square w-full bg-surface" />
                  )}
                  <div className="p-3">
                    <p className="text-sm font-semibold">
                      {formatHebrewDay(photo.capture_date ?? todayIsoDate())}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">נשמר לשרת</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Button
            className="w-full sm:w-auto"
            disabled={isReviewing}
            onClick={handleReview}
          >
            <Icon name="auto_awesome" />
            {isReviewing ? "שומר ובודק..." : "שמור ובדוק"}
          </Button>
          {draftLog ? (
            <div className="rounded-[1.2rem] bg-surface-plain px-4 py-3 text-sm text-on-surface-muted shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]">
              טיוטת יומן #{draftLog.id} פעילה לצמח הזה
            </div>
          ) : null}
        </div>
      </section>

      <section className="rounded-[1.6rem] bg-surface-low p-4 shadow-paper md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-on-surface-muted">4. קבל בדיקת המשך</p>
            <h2 className="mt-2 font-headline text-xl font-extrabold md:text-2xl">
              מה חסר לפני שממשיכים
            </h2>
          </div>
          {selectedPlant ? (
            <StatusPill status={selectedPlant.status as HealthStatus} />
          ) : null}
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            <div className="assistant-wash rounded-[1.4rem] p-4">
              <p className="font-semibold text-caution">
                {review?.headline ?? "אחרי שמירה לשרת תופיע כאן המלצה מה חסר או אם אפשר להמשיך."}
              </p>
              <p className="mt-2 text-sm leading-6 text-on-surface">
                {review?.summary ??
                  "הבדיקה מתבססת על מצב הצמח, ההשקיה האחרונה, התמונות שכבר נשמרו, והשאלות שעדיין פתוחות."}
              </p>
            </div>

            <div className="rounded-[1.4rem] bg-surface-plain p-4">
              <p className="font-semibold">צילומים שכדאי להוסיף</p>
              <div className="mt-3 space-y-3">
                {(review?.requestedPhotos.length
                  ? review.requestedPhotos
                  : inspectionSteps.slice(0, 2).map((step) => step.note)
                ).map((item) => (
                  <div key={item} className="flex gap-3 text-sm leading-6 text-on-surface-muted">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" />
                    <p>{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-[1.4rem] bg-surface-plain p-4">
            <p className="font-semibold">הקשר מהשרת</p>
            <div className="mt-3 space-y-3 text-sm leading-6 text-on-surface-muted">
              {(review?.contextNotes ?? inspectionSteps.map((step) => step.note)).map((item) => (
                <div key={item} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-secondary" />
                  <p>{item}</p>
                </div>
              ))}
              {plantLogCount > 0 ? <p>עד כה נספרו {plantLogCount} יומנים לצמח הזה.</p> : null}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[1.6rem] bg-surface-low p-4 shadow-paper md:p-5">
        <p className="text-sm font-semibold text-on-surface-muted">5. השלם ועבור לצמח הבא</p>
        <div className="mt-5 space-y-5">
          <label className="block">
            <span className="text-sm font-semibold text-on-surface-muted">הערות לבדיקה הזו</span>
            <textarea
              className="studio-field studio-textarea mt-3"
              onChange={(event) => setNotes(event.target.value)}
              value={notes}
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-on-surface-muted">שאלת אימות קצרה</span>
            <p className="mt-3 rounded-[1.2rem] bg-surface-plain p-4 text-sm leading-6 text-on-surface">
              {plantDetail?.follow_up_questions[0] ??
                inspectionSteps[2]?.note ??
                "אם יש פרט שחסר בצילום, כתוב אותו כאן לפני המעבר לצמח הבא."}
            </p>
            <textarea
              className="studio-field studio-textarea mt-3"
              onChange={(event) => setVerificationAnswer(event.target.value)}
              placeholder="כתוב כאן את תשובתך או מה חסר לצילום."
              value={verificationAnswer}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="paper-soft flex items-center justify-between rounded-[1.3rem] p-4">
              <span className="font-semibold">סמן אם בוצעה השקיה</span>
              <input
                checked={watered}
                className="h-4 w-4 accent-[#c4510e]"
                onChange={(event) => setWatered(event.target.checked)}
                type="checkbox"
              />
            </label>
            <label className="paper-soft flex items-center justify-between rounded-[1.3rem] p-4">
              <span className="font-semibold">השקיה עד נגר</span>
              <input
                checked={untilRunoff}
                className="h-4 w-4 accent-[#c4510e]"
                disabled={!watered}
                onChange={(event) => setUntilRunoff(event.target.checked)}
                type="checkbox"
              />
            </label>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              className="w-full sm:w-auto"
              disabled={isFinalizing || !draftLog || !review?.readyToContinue}
              onClick={handleContinue}
            >
              <Icon name="arrow_forward" />
              {isFinalizing
                ? "שומר ומתקדם..."
                : nextPlant
                  ? `סיים ועבור אל ${nextPlant.name_he}`
                  : "סיים בדיקה"}
            </Button>
            <Button className="w-full sm:w-auto" href="/logs" variant="secondary">
              <Icon name="menu_book" />
              פתח יומן
            </Button>
          </div>

          {savedLog ? (
            <div className="rounded-[1.4rem] border border-secondary/25 bg-secondary/10 p-4">
              <p className="font-semibold text-secondary">הבדיקה נשמרה</p>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                {savedLog.summary} · {formatHebrewDay(savedLog.date)}
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Button href={`/plants/${savedLog.plants[0]?.slug ?? selectedPlantSlug}`} variant="secondary">
                  <Icon name="potted_plant" />
                  עבור לפרטי הצמח
                </Button>
                <Button href="/logs" variant="secondary">
                  <Icon name="menu_book" />
                  פתח את היומן
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
