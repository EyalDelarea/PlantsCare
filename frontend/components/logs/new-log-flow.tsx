"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { PhotoCaptureActions } from "@/components/ui/photo-capture-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import { getPlantInspectionSteps } from "@/lib/inspection";
import { buildPhotoReview } from "@/lib/photo-review";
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
  id: string;
  file: File;
  name: string;
  previewUrl: string;
  source: "camera" | "gallery";
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getPlanterPlants(plants: PlantRead[], planterId: string) {
  return plants.filter((plant) => String(plant.planter_id) === planterId);
}

function createPendingPhoto(file: File, source: "camera" | "gallery"): PendingPhoto {
  return {
    id:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    file,
    name: file.name,
    previewUrl: URL.createObjectURL(file),
    source,
  };
}

function getNextPlant(plants: PlantRead[], currentSlug: string) {
  const currentIndex = plants.findIndex((plant) => plant.slug === currentSlug);
  if (currentIndex === -1) {
    return null;
  }
  return plants[currentIndex + 1] ?? null;
}

const reviewToneStyles = {
  ready: "border-secondary/20 bg-secondary/10 text-secondary",
  suggested: "border-tertiary/20 bg-tertiary/10 text-caution",
  important: "border-primary/20 bg-primary/10 text-primary",
} as const;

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
  const [notes, setNotes] = useState(
    initialPlantDetail
      ? `בדיקה חדשה עבור ${initialPlantDetail.name_he}. אני רוצה לוודא אם חסר עוד צילום לפני ניתוח.`
      : "",
  );
  const [verificationAnswer, setVerificationAnswer] = useState("");
  const [watered, setWatered] = useState(false);
  const [untilRunoff, setUntilRunoff] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [uploadedPhotos, setUploadedPhotos] = useState<PhotoEntryRead[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [savedLog, setSavedLog] = useState<DailyLogRead | null>(null);
  const [isPending, startTransition] = useTransition();
  const pendingPhotosRef = useRef<PendingPhoto[]>([]);

  const planterPlants = getPlanterPlants(plants, selectedPlanterId);
  const selectedPlanter =
    planters.find((planter) => String(planter.id) === selectedPlanterId) ?? null;
  const selectedPlant =
    planterPlants.find((plant) => plant.slug === selectedPlantSlug) ?? null;
  const nextPlant = selectedPlantSlug ? getNextPlant(plants, selectedPlantSlug) : null;

  useEffect(() => {
    pendingPhotosRef.current = pendingPhotos;
  }, [pendingPhotos]);

  useEffect(() => {
    return () => {
      pendingPhotosRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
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
    if (!selectedPlant) {
      return;
    }

    setNotes(`בדיקה חדשה עבור ${selectedPlant.name_he}. אני רוצה לוודא אם חסר עוד צילום לפני ניתוח.`);
    setVerificationAnswer("");
    setWatered(false);
    setUntilRunoff(false);
    setUploadedPhotos([]);
    setSavedLog(null);
    setSaveError(null);
    setPendingPhotos((current) => {
      current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
      return [];
    });
  }, [selectedPlant, selectedPlantSlug]);

  const inspectionSteps = plantDetail
    ? getPlantInspectionSteps({
        ...plantDetail,
        issues: plantDetail.issues,
        planter: plantDetail.planter,
        follow_up_questions: plantDetail.follow_up_questions,
      })
    : [
        {
          id: "photo",
          title: "צילום ראשון",
          note: "צלם עכשיו את כל הצמח בתוך הפריים.",
        },
      ];
  const photoReview = buildPhotoReview(plantDetail, pendingPhotos.length);

  function removePendingPhoto(photoId: string) {
    setPendingPhotos((current) => {
      const target = current.find((photo) => photo.id === photoId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return current.filter((photo) => photo.id !== photoId);
    });
    setSavedLog(null);
    setUploadedPhotos([]);
    setSaveError(null);
  }

  function clearPendingPhotos() {
    setPendingPhotos((current) => {
      current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
      return [];
    });
  }

  function handlePhotoSelect(file: File | null, source: "camera" | "gallery") {
    if (!file) {
      return;
    }

    setPendingPhotos((current) => [...current, createPendingPhoto(file, source)]);
    setSavedLog(null);
    setUploadedPhotos([]);
    setSaveError(null);
  }

  function handleSave() {
    if (!plantDetail || !selectedPlant || !selectedPlanter) {
      setSaveError("צריך לבחור אדנית וצמח לפני שממשיכים.");
      return;
    }

    if (pendingPhotos.length === 0) {
      setSaveError("צריך לצלם לפחות תמונה אחת לפני ששומרים את הבדיקה.");
      return;
    }

    setSaveError(null);

    startTransition(async () => {
      let createdLog: DailyLogRead | null = null;

      try {
        createdLog = await balconyApi.createLog({
          date: todayIsoDate(),
          summary: `בדיקה חדשה עבור ${plantDetail.name_he}`,
          user_notes: [
            notes.trim(),
            verificationAnswer.trim() ? `אימות: ${verificationAnswer.trim()}` : null,
          ]
            .filter(Boolean)
            .join("\n"),
          completion_status: "done",
          plant_ids: [plantDetail.id],
        });

        const uploaded = await balconyApi.uploadPhotos({
          daily_log_id: createdLog.id,
          plant_id: plantDetail.id,
          planter_id: selectedPlanter.id,
          files: pendingPhotos.map((photo) => photo.file),
        });

        if (watered) {
          await balconyApi.createWateringEvent({
            date: todayIsoDate(),
            plant_id: plantDetail.id,
            planter_id: selectedPlanter.id,
            daily_log_id: createdLog.id,
            watered: true,
            until_runoff: untilRunoff,
            notes: notes.trim() || `עודכן מתוך מסך בדיקה עבור ${plantDetail.name_he}`,
          });
        }

        const refreshedPlant = await balconyApi.getPlant(plantDetail.slug);
        setPlantDetail(refreshedPlant);
        setUploadedPhotos(uploaded);
        setSavedLog({
          ...createdLog,
          photo_urls: uploaded
            .map((photo) => photo.thumbnail_url ?? photo.image_url)
            .filter((value): value is string => Boolean(value)),
          photo_count: uploaded.length,
        });
        clearPendingPhotos();
      } catch (error) {
        if (createdLog) {
          setSavedLog(createdLog);
        }
        setSaveError(
          error instanceof Error
            ? error.message
            : "הבדיקה נשמרה חלקית אבל לא כל הפעולות הושלמו בהצלחה.",
        );
      }
    });
  }

  return (
    <div className="space-y-6 md:space-y-8">
      <section className="space-y-3">
        <p className="text-metric text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          {selectedPlanter?.location_description ?? "בחר אדנית"}
        </p>
        <h1 className="font-headline text-3xl font-extrabold tracking-tight md:text-5xl">
          בדיקה חדשה עבור צמח
        </h1>
        <p className="max-w-3xl text-base leading-7 text-on-surface-muted md:text-lg">
          בחר אדנית, בחר צמח, צלם תמונה אחת או יותר, קבל סקירת בדיקה לפי ההקשר הקיים, ואז
          שמור הכול לשרת והמשך לצמח הבא.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.08fr_0.92fr] lg:gap-8">
        <div className="space-y-5">
          <section className="rounded-[1.7rem] bg-surface-low p-4 shadow-paper md:p-6">
            <p className="text-sm font-semibold text-on-surface-muted">1. בחר אדנית</p>
            <div className="mt-4 grid grid-cols-2 gap-2 md:flex md:flex-wrap md:gap-3">
              {planters.map((planter) => (
                <button
                  key={planter.id}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-semibold transition",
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

          <section className="rounded-[1.7rem] bg-surface-low p-4 shadow-paper md:p-6">
            <p className="text-sm font-semibold text-on-surface-muted">2. בחר צמח</p>
            <div className="mt-4 grid grid-cols-2 gap-2 md:flex md:flex-wrap md:gap-3">
              {planterPlants.map((plant) => (
                <button
                  key={plant.slug}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-semibold transition",
                    plant.slug === selectedPlantSlug
                      ? "bg-terracotta text-white shadow-paper"
                      : "bg-surface-plain text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]",
                  )}
                  onClick={() => setSelectedPlantSlug(plant.slug)}
                  type="button"
                >
                  {plant.name_he}
                </button>
              ))}
            </div>
            {selectedPlant ? (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <StatusPill status={selectedPlant.status as HealthStatus} />
                <p className="text-sm text-on-surface-muted">{selectedPlant.location}</p>
              </div>
            ) : null}
            {detailError ? (
              <p className="mt-4 text-sm font-semibold text-caution">{detailError}</p>
            ) : null}
          </section>

          <section className="rounded-[1.7rem] bg-surface-low p-4 shadow-paper md:p-6">
            <div className="paper-soft rounded-[1.45rem] px-4 py-6 text-center md:px-6 md:py-8">
              <Icon className="mx-auto text-4xl text-primary md:text-5xl" name="add_a_photo" />
              <h2 className="mt-4 font-headline text-xl font-extrabold md:text-2xl">3. צלם ושמור</h2>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted md:text-base">
                הצילום הראשי פותח את המצלמה האחורית בטלפון. כל תמונה שתבחר כאן תישמר אחר כך
                לשרת כחלק מהיומן של הצמח.
              </p>
              <div className="mx-auto mt-5 max-w-2xl space-y-2 text-right text-sm text-on-surface-muted">
                {inspectionSteps.slice(0, 2).map((step) => (
                  <p key={step.id}>{step.note}</p>
                ))}
              </div>
              <PhotoCaptureActions
                className="mx-auto mt-5 max-w-xl"
                cameraLabel="הוסף צילום מהמצלמה"
                galleryLabel="או בחר מהגלריה"
                onSelect={handlePhotoSelect}
              />
            </div>

            {pendingPhotos.length > 0 ? (
              <div className="mt-5 space-y-4 rounded-[1.45rem] bg-surface-plain p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">תמונות שמוכנות לשמירה</p>
                    <p className="mt-1 text-sm text-on-surface-muted">
                      {pendingPhotos.length} תמונות יישמרו לשרת עם היומן הזה.
                    </p>
                  </div>
                  <Button
                    className="w-full sm:w-auto"
                    onClick={() => {
                      clearPendingPhotos();
                      setSavedLog(null);
                      setUploadedPhotos([]);
                    }}
                    variant="secondary"
                  >
                    <Icon name="refresh" />
                    נקה הכול
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {pendingPhotos.map((photo) => (
                    <div key={photo.id} className="overflow-hidden rounded-[1.2rem] bg-background">
                      <img
                        alt={photo.name}
                        className="aspect-[4/3] w-full object-cover"
                        src={photo.previewUrl}
                      />
                      <div className="flex items-center justify-between gap-3 p-3">
                        <div>
                          <p className="line-clamp-1 text-sm font-semibold">{photo.name}</p>
                          <p className="mt-1 text-xs text-on-surface-muted">
                            {photo.source === "camera" ? "מצלמה חיה" : "גלריה"}
                          </p>
                        </div>
                        <button
                          className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-primary"
                          onClick={() => removePendingPhoto(photo.id)}
                          type="button"
                        >
                          הסר
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-[1.7rem] bg-surface-low p-4 shadow-paper md:p-6">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <h2 className="font-headline text-xl font-extrabold text-caution md:text-2xl">
                4. סקירת בדיקה לפני ניתוח
              </h2>
            </div>
            <div className="mt-5 space-y-3">
              {photoReview.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "rounded-[1.2rem] border p-4",
                    reviewToneStyles[item.level],
                  )}
                >
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">{item.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-5">
              <label className="block">
                <span className="text-sm font-semibold text-on-surface-muted">מה אתה רוצה לבדוק?</span>
                <textarea
                  className="studio-field studio-textarea mt-3"
                  onChange={(event) => setNotes(event.target.value)}
                  value={notes}
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-on-surface-muted">שאלת אימות נוכחית</span>
                <p className="mt-3 rounded-[1.2rem] bg-surface-plain p-4 text-sm leading-6 text-on-surface">
                  {inspectionSteps[2]?.note ?? "אם משהו חסר בצילום, כתוב כאן מה חסר או מה חדש."}
                </p>
                <textarea
                  className="studio-field studio-textarea mt-3"
                  onChange={(event) => setVerificationAnswer(event.target.value)}
                  placeholder="כתוב כאן מה ראית, מה חדש, או איזה אזור צריך עוד צילום."
                  value={verificationAnswer}
                />
              </label>

              <div className="grid gap-3">
                <label className="paper-soft flex items-center justify-between rounded-[1.2rem] p-4">
                  <span className="font-semibold">סמן אם בוצעה השקיה</span>
                  <input
                    checked={watered}
                    className="h-4 w-4 accent-[#c4510e]"
                    onChange={(event) => setWatered(event.target.checked)}
                    type="checkbox"
                  />
                </label>
                <label className="paper-soft flex items-center justify-between rounded-[1.2rem] p-4">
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

              {saveError ? <p className="text-sm font-semibold text-caution">{saveError}</p> : null}

              {savedLog ? (
                <div className="rounded-[1.4rem] border border-secondary/25 bg-secondary/10 p-4">
                  <p className="font-semibold text-secondary">הבדיקה נשמרה לשרת</p>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                    {savedLog.summary} · {formatHebrewDay(savedLog.date)} · {savedLog.photo_count} תמונות
                  </p>

                  {uploadedPhotos.length > 0 ? (
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {uploadedPhotos.map((photo) => (
                        <img
                          key={photo.id}
                          alt={`תמונה שמורה ${photo.id}`}
                          className="aspect-[4/3] w-full rounded-[1rem] object-cover"
                          src={photo.thumbnail_url ?? photo.image_url ?? ""}
                        />
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-4 grid gap-3 sm:flex sm:flex-wrap">
                    {nextPlant ? (
                      <Button
                        className="w-full sm:w-auto"
                        href={`/logs/new?planter=${nextPlant.planter_id}&plant=${nextPlant.slug}`}
                      >
                        <Icon name="arrow_forward" />
                        המשך לצמח הבא
                      </Button>
                    ) : null}
                    <Button className="w-full sm:w-auto" href="/logs" variant="secondary">
                      <Icon name="menu_book" />
                      פתח יומן
                    </Button>
                    {plantDetail ? (
                      <Button className="w-full sm:w-auto" href={`/plants/${plantDetail.slug}`} variant="secondary">
                        <Icon name="potted_plant" />
                        עבור לפרטי הצמח
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="grid gap-3 sm:flex sm:flex-wrap">
                <Button
                  className="w-full sm:w-auto"
                  disabled={isPending}
                  onClick={handleSave}
                >
                  <Icon name="send" />
                  {isPending ? "שומר..." : "שמור והמשך"}
                </Button>
                <Button className="w-full sm:w-auto" href="/logs" variant="secondary">
                  <Icon name="menu_book" />
                  פתח יומן
                </Button>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-[1.7rem] bg-surface-low p-4 shadow-paper md:p-6">
            <h2 className="font-headline text-xl font-extrabold text-primary md:text-2xl">
              הקשר קיים לצמח
            </h2>
            <div className="mt-5 space-y-4">
              <div className="paper-soft rounded-[1.2rem] p-4">
                <p className="text-metric text-xs uppercase tracking-[0.22em] text-on-surface-muted">
                  אדנית
                </p>
                <p className="mt-2 font-semibold">{selectedPlanter?.name ?? "לא נבחר"}</p>
              </div>
              <div className="paper-soft rounded-[1.2rem] p-4">
                <p className="text-metric text-xs uppercase tracking-[0.22em] text-on-surface-muted">
                  צמח
                </p>
                <p className="mt-2 font-semibold">{plantDetail?.name_he ?? "לא נבחר"}</p>
                {plantDetail?.status ? (
                  <div className="mt-3">
                    <StatusPill status={plantDetail.status as HealthStatus} />
                  </div>
                ) : null}
              </div>
              <div className="paper-soft rounded-[1.2rem] p-4">
                <p className="text-metric text-xs uppercase tracking-[0.22em] text-on-surface-muted">
                  היסטוריית תמונות
                </p>
                <p className="mt-2 font-semibold">{plantDetail?.gallery.length ?? 0} תמונות קודמות</p>
                {plantDetail?.last_watered ? (
                  <p className="mt-2 text-sm text-on-surface-muted">
                    השקיה אחרונה: {formatHebrewDay(plantDetail.last_watered)}
                  </p>
                ) : null}
              </div>
            </div>

            {plantDetail?.image ? (
              <div className="mt-5 overflow-hidden rounded-[1.3rem] bg-surface">
                <img
                  alt={plantDetail.name_he}
                  className="aspect-[4/3] w-full object-cover"
                  src={plantDetail.image}
                />
                <div className="p-4">
                  <p className="text-sm font-semibold">התמונה האחרונה שנשמרה לצמח</p>
                </div>
              </div>
            ) : null}
          </section>

          <section className="assistant-wash rounded-[1.7rem] p-4 md:p-6">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="check_circle" />
              <h2 className="font-headline text-xl font-extrabold text-caution md:text-2xl">
                user story לבדיקת צמח
              </h2>
            </div>
            <ol className="mt-5 space-y-3 text-sm leading-6 text-on-surface">
              <li className="paper-soft rounded-[1.2rem] p-4">בחר אדנית אחת מתוך המרפסת.</li>
              <li className="paper-soft rounded-[1.2rem] p-4">בחר את הצמח הבא שדורש בדיקה.</li>
              <li className="paper-soft rounded-[1.2rem] p-4">צלם תמונה אחת או יותר ושמור אותן לשרת.</li>
              <li className="paper-soft rounded-[1.2rem] p-4">
                קבל סקירת בדיקה לפי ההיסטוריה, ההשקיה והסטטוס של הצמח.
              </li>
              <li className="paper-soft rounded-[1.2rem] p-4">שמור את היומן והמשך לצמח הבא.</li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
