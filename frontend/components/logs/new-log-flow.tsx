"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";

import { PhotoCaptureActions } from "@/components/ui/photo-capture-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import { getPlantInspectionSteps } from "@/lib/inspection";
import type { DailyLogRead, HealthStatus, PlantDetailRead, PlantRead, PlanterRead } from "@/lib/types";
import { cn, formatHebrewDay } from "@/lib/utils";

interface NewLogFlowProps {
  initialPlantDetail: PlantDetailRead | null;
  initialPlantSlug?: string;
  initialPlanterId?: string;
  planters: PlanterRead[];
  plants: PlantRead[];
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getPlanterPlants(plants: PlantRead[], planterId: string) {
  return plants.filter((plant) => String(plant.planter_id) === planterId);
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
  const [notes, setNotes] = useState(
    initialPlantDetail
      ? `צילמתי את ${initialPlantDetail.name_he} ואני רוצה לבדוק אם חסר צילום נוסף או אימות קצר לפני ניתוח.`
      : "",
  );
  const [verificationAnswer, setVerificationAnswer] = useState("");
  const [watered, setWatered] = useState(false);
  const [untilRunoff, setUntilRunoff] = useState(false);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoSource, setPhotoSource] = useState<"camera" | "gallery" | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [savedLog, setSavedLog] = useState<DailyLogRead | null>(null);
  const [isPending, startTransition] = useTransition();

  const planterPlants = getPlanterPlants(plants, selectedPlanterId);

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
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const selectedPlanter =
    planters.find((planter) => String(planter.id) === selectedPlanterId) ?? null;
  const selectedPlant =
    planterPlants.find((plant) => plant.slug === selectedPlantSlug) ?? null;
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
          title: "בקשת צילום",
          note: "צלם עכשיו את כל הצמח בתוך הפריים, ורק אם צריך הוסף גם צילום קרוב.",
        },
        {
          id: "detail",
          title: "צילום נוסף אם חסר",
          note: "אם חלק מהעלים, הגבעול או בסיס האדנית לא נראים, נבקש השלמה.",
        },
        {
          id: "question",
          title: "שאלת אימות אפשרית",
          note: "אם עדיין חסר הקשר, תופיע שאלה קצרה אחת לפני שנמשיך לניתוח.",
        },
      ];

  function handlePhotoSelect(file: File | null, source: "camera" | "gallery") {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }

    setPhotoSource(source);
    setPhotoName(file?.name ?? null);
    setPhotoPreviewUrl(file ? URL.createObjectURL(file) : null);
    setSavedLog(null);
    setSaveError(null);
  }

  function resetPhoto() {
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
    }
    setPhotoPreviewUrl(null);
    setPhotoName(null);
    setPhotoSource(null);
    setSavedLog(null);
  }

  function handleSave() {
    if (!plantDetail || !selectedPlant || !selectedPlanter) {
      setSaveError("צריך לבחור אדנית וצמח לפני שממשיכים.");
      return;
    }

    if (!photoName) {
      setSaveError("צריך לבחור או לצלם תמונה לפני ששומרים את הבדיקה.");
      return;
    }

    setSaveError(null);

    startTransition(async () => {
      try {
        const log = await balconyApi.createLog({
          date: todayIsoDate(),
          summary: `בדיקה חדשה עבור ${plantDetail.name_he}`,
          user_notes: [
            notes.trim(),
            verificationAnswer.trim() ? `אימות: ${verificationAnswer.trim()}` : null,
            `תמונה מקומית: ${photoName}`,
            "הערה: קובץ התמונה עדיין לא נשמר לשרת עד שנחבר upload endpoint.",
          ]
            .filter(Boolean)
            .join("\n"),
          completion_status: "done",
          plant_ids: [plantDetail.id],
        });

        if (watered) {
          await balconyApi.createWateringEvent({
            date: todayIsoDate(),
            plant_id: plantDetail.id,
            planter_id: selectedPlanter.id,
            daily_log_id: log.id,
            watered: true,
            until_runoff: untilRunoff,
            notes: notes.trim() || `עודכן מתוך מסך בדיקה עבור ${plantDetail.name_he}`,
          });
        }

        setSavedLog(log);
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "לא הצלחנו לשמור את הבדיקה.");
      }
    });
  }

  return (
    <div className="space-y-8">
      <section>
        <p className="text-metric text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          {selectedPlanter?.location_description ?? "בחר אדנית"}
        </p>
        <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
          צילום ובדיקה
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
          ברירת המחדל כאן היא צילום חי מהטלפון. אחרי הצילום תופיע בקשת אימות קצרה לצמח שנבחר,
          ואז אפשר לשמור יומן והשקיה ל-backend.
        </p>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <p className="text-sm font-semibold text-on-surface-muted">1. בחר אדנית</p>
            <div className="mt-4 flex flex-wrap gap-3">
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

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <p className="text-sm font-semibold text-on-surface-muted">2. בחר צמח</p>
            <div className="mt-4 flex flex-wrap gap-3">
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
              <div className="mt-5 flex items-center gap-3">
                <StatusPill status={selectedPlant.status as HealthStatus} />
                <p className="text-sm text-on-surface-muted">{selectedPlant.location}</p>
              </div>
            ) : null}
            {detailError ? (
              <p className="mt-4 text-sm font-semibold text-caution">{detailError}</p>
            ) : null}
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <div className="paper-soft rounded-[1.8rem] px-6 py-8 text-center">
              <Icon className="mx-auto text-5xl text-primary" name="add_a_photo" />
              <h2 className="mt-4 font-headline text-2xl font-extrabold">3. צלם עכשיו</h2>
              <p className="mt-2 text-on-surface-muted">
                הפעולה הראשית פותחת את המצלמה החיה. לאחר מכן נשמור את פרטי הבדיקה לשרת.
              </p>
              <p className="mt-1 text-sm text-on-surface-muted">
                כרגע קובץ התמונה נשאר מקומי בדפדפן עד שנחבר upload endpoint מלא.
              </p>
              <div className="mx-auto mt-6 max-w-md space-y-3 text-right text-sm text-on-surface-muted">
                <p>{inspectionSteps[0]?.note}</p>
                <p>{inspectionSteps[1]?.note}</p>
                <p>תאורה טבעית עדיפה על צל כבד או פלאש קרוב.</p>
              </div>
              <PhotoCaptureActions
                className="mx-auto mt-6 max-w-xl"
                cameraLabel="צלם עכשיו בטלפון"
                galleryLabel="או בחר תמונה קיימת"
                onSelect={handlePhotoSelect}
              />
            </div>

            {photoPreviewUrl ? (
              <div className="mt-6 space-y-4 rounded-[1.6rem] bg-surface-plain p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">תמונה נבחרה</p>
                    <p className="mt-1 text-sm text-on-surface-muted">
                      {photoName} · {photoSource === "camera" ? "מצלמה חיה" : "גלריה"}
                    </p>
                  </div>
                  <Button onClick={resetPhoto} variant="secondary">
                    <Icon name="refresh" />
                    צלם שוב
                  </Button>
                </div>
                <img
                  alt={photoName ?? "תצוגה מקדימה"}
                  className="max-h-[26rem] w-full rounded-[1.4rem] object-cover"
                  src={photoPreviewUrl}
                />
              </div>
            ) : null}
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">4. אימות קצר ושמירה</h2>
            <div className="mt-6 space-y-5">
              <label className="block">
                <span className="text-sm font-semibold text-on-surface-muted">
                  מה אתה רוצה לבדוק?
                </span>
                <textarea
                  className="studio-field studio-textarea mt-4"
                  onChange={(event) => setNotes(event.target.value)}
                  value={notes}
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-on-surface-muted">
                  שאלת אימות לצמח הזה
                </span>
                <p className="mt-3 rounded-[1.2rem] bg-surface-plain p-4 text-sm leading-6 text-on-surface">
                  {inspectionSteps[2]?.note}
                </p>
                <textarea
                  className="studio-field studio-textarea mt-4"
                  onChange={(event) => setVerificationAnswer(event.target.value)}
                  placeholder="כתוב כאן את תשובתך או ציין מה חסר לצילום."
                  value={verificationAnswer}
                />
              </label>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="paper-soft flex items-center justify-between rounded-[1.4rem] p-4">
                  <span className="font-semibold">סמן אם בוצעה השקיה</span>
                  <input
                    checked={watered}
                    className="h-4 w-4 accent-[#c4510e]"
                    onChange={(event) => setWatered(event.target.checked)}
                    type="checkbox"
                  />
                </label>
                <label className="paper-soft flex items-center justify-between rounded-[1.4rem] p-4">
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
                <div className="rounded-[1.5rem] border border-secondary/25 bg-secondary/10 p-5">
                  <p className="font-semibold text-secondary">היומן נשמר ל-backend</p>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                    {savedLog.summary} · {formatHebrewDay(savedLog.date)}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button href="/logs">
                      <Icon name="menu_book" />
                      פתח יומן
                    </Button>
                    {plantDetail ? (
                      <Button href={`/plants/${plantDetail.slug}`} variant="secondary">
                        <Icon name="potted_plant" />
                        חזור לצמח
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <Button
                  className="min-w-[12rem]"
                  disabled={isPending}
                  onClick={handleSave}
                >
                  <Icon name="send" />
                  {isPending ? "שומר..." : "שמור והמשך"}
                </Button>
                <Button href="/logs" variant="secondary">
                  <Icon name="menu_book" />
                  פתח יומן
                </Button>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-8 lg:col-span-5">
          <section className="assistant-wash rounded-[2rem] p-6">
            <div className="flex items-center gap-3">
              <Icon className="text-tertiary" filled name="auto_awesome" />
              <h2 className="font-headline text-2xl font-extrabold text-caution">
                איך ה-AI מתקדם
              </h2>
            </div>
            <div className="mt-5 space-y-4">
              {inspectionSteps.map((step, index) => (
                <div key={step.id} className="paper-soft rounded-[1.4rem] p-4">
                  <p className="text-metric text-xs uppercase tracking-[0.22em] text-primary">
                    שלב 0{index + 1}
                  </p>
                  <p className="mt-2 text-sm font-semibold">{step.title}</p>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">{step.note}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper">
            <h2 className="font-headline text-2xl font-extrabold">הקשר נוכחי</h2>
            <div className="mt-5 space-y-4">
              <div className="paper-soft rounded-[1.4rem] p-4">
                <p className="text-metric text-xs uppercase tracking-[0.22em] text-on-surface-muted">
                  אדנית
                </p>
                <p className="mt-2 font-semibold">{selectedPlanter?.name ?? "לא נבחר"}</p>
              </div>
              <div className="paper-soft rounded-[1.4rem] p-4">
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
              <div className="paper-soft rounded-[1.4rem] p-4">
                <p className="text-metric text-xs uppercase tracking-[0.22em] text-on-surface-muted">
                  מה נשמר כבר לשרת
                </p>
                <ul className="mt-3 space-y-2 text-sm text-on-surface-muted">
                  <li>יומן בדיקה עם קישור לצמח</li>
                  <li>אירוע השקיה אם סימנת השקיה</li>
                  <li>תשובת אימות בתוך הערות היומן</li>
                </ul>
              </div>
            </div>
            {savedLog ? (
              <div className="mt-6">
                <Link
                  className="text-sm font-semibold text-primary"
                  href={`/plants/${savedLog.plants[0]?.slug ?? selectedPlantSlug}`}
                >
                  עבור לפרטי הצמח
                </Link>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
