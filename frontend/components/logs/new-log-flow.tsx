"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { InlineFollowupQuestionPanel } from "@/components/logs/inline-followup-question-panel";
import { AnalysisPoller } from "@/components/plants/analysis-poller";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PhotoCaptureActions } from "@/components/ui/photo-capture-actions";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import {
  buildPlantPhotoReview,
  type PlantPhotoReview,
} from "@/lib/photo-review";
import type {
  AIAnalysisRead,
  DailyLogRead,
  HealthStatus,
  LogEventTag,
  PhotoEntryRead,
  PlantDetailRead,
  PlantRead,
  PlanterRead,
} from "@/lib/types";

const TODAY = new Date().toISOString().slice(0, 10);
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

interface UploadReceipt {
  batchPhotoCount: number;
  plantName: string;
  totalPhotoCount: number;
  uploadedAt: string;
}

interface SubmissionReceipt {
  photoCount: number;
  plantName: string;
  sentAt: string;
  nextPlantName: string | null;
  temperatureC: number | null;
  watered: boolean;
}

interface NormalizedFollowupQuestion {
  options: string[];
  question: string;
}

const STANDALONE_PLANTER_ID = "__standalone__";

const LOG_EVENT_OPTIONS: Array<{ value: LogEventTag; label: string; hint: string }> = [
  {
    value: "fertilized",
    label: "דישון",
    hint: "הוספת דשן או הזנה אחרת.",
  },
  {
    value: "repotted",
    label: "העברה לעציץ",
    hint: "החלפת עציץ או רענון מצע.",
  },
  {
    value: "treated_for_pests",
    label: "טיפול במזיקים",
    hint: "רסס, ניקוי או טיפול נקודתי.",
  },
  {
    value: "new_plant_added",
    label: "צמח חדש",
    hint: "נוסף צמח חדש לאדנית או לעציץ.",
  },
  {
    value: "pruned",
    label: "גיזום",
    hint: "הסרת עלים, פריחה או ענפים.",
  },
];


function planterGroupId(plant: Pick<PlantRead, "planter_id">) {
  return plant.planter_id === null ? STANDALONE_PLANTER_ID : String(plant.planter_id);
}

function getPlanterPlants(plants: PlantRead[], planterId: string) {
  return plants.filter((plant) => planterGroupId(plant) === planterId);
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

function normalizeFollowupQuestion(value: unknown): NormalizedFollowupQuestion | null {
  if (typeof value === "string") {
    const question = value.trim();
    return question ? { question, options: [] } : null;
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  const questionValue = (value as { question?: unknown }).question;
  if (typeof questionValue !== "string" || !questionValue.trim()) {
    return null;
  }

  const options = Array.isArray((value as { options?: unknown }).options)
    ? ((value as { options?: unknown[] }).options ?? [])
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];

  return {
    question: questionValue.trim(),
    options,
  };
}
export function NewLogFlow({
  initialPlantDetail,
  initialPlantSlug,
  initialPlanterId,
  planters,
  plants,
}: NewLogFlowProps) {
  const initialGroupId =
    initialPlanterId ??
    (initialPlantDetail ? planterGroupId(initialPlantDetail) : undefined) ??
    (plants[0] ? planterGroupId(plants[0]) : String(planters[0]?.id ?? ""));
  const [selectedPlanterId, setSelectedPlanterId] = useState(
    initialGroupId,
  );
  const [selectedPlantSlug, setSelectedPlantSlug] = useState(initialPlantSlug ?? "");
  const [plantDetail, setPlantDetail] = useState<PlantDetailRead | null>(initialPlantDetail);
  const [logDate, setLogDate] = useState(TODAY);
  const [allLogs, setAllLogs] = useState<DailyLogRead[]>([]);
  const [optionalNote, setOptionalNote] = useState("");
  const [eventTags, setEventTags] = useState<LogEventTag[]>([]);
  const [followupAnswerDraft, setFollowupAnswerDraft] = useState("");
  const [followupError, setFollowupError] = useState<string | null>(null);
  const [isSubmittingFollowup, setIsSubmittingFollowup] = useState(false);
  const [watered, setWatered] = useState(false);
  const [recordTemperature, setRecordTemperature] = useState(false);
  const [temperatureValue, setTemperatureValue] = useState("");
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [savedPhotos, setSavedPhotos] = useState<PhotoEntryRead[]>([]);
  const [latestUploadedPhotos, setLatestUploadedPhotos] = useState<PhotoEntryRead[]>([]);
  const [currentAnalysisId, setCurrentAnalysisId] = useState<number | null>(
    initialPlantDetail?.analysis_id ?? null,
  );
  const [currentAnalysis, setCurrentAnalysis] = useState<AIAnalysisRead | null>(null);
  const [draftLog, setDraftLog] = useState<DailyLogRead | null>(null);
  const [plantLogCount, setPlantLogCount] = useState(0);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [flowMessage, setFlowMessage] = useState<string | null>(null);
  const [savedLog, setSavedLog] = useState<DailyLogRead | null>(null);
  const [lastUploadReceipt, setLastUploadReceipt] = useState<UploadReceipt | null>(null);
  const [lastSubmissionReceipt, setLastSubmissionReceipt] =
    useState<SubmissionReceipt | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const pendingPhotosRef = useRef<PendingPhoto[]>([]);
  const savedPhotosRef = useRef<PhotoEntryRead[]>([]);
  const immediateWateringEventIdRef = useRef<number | null>(null);
  const takeAnotherPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const planterPlants = getPlanterPlants(plants, selectedPlanterId);
  const selectedPlanter =
    selectedPlanterId === STANDALONE_PLANTER_ID
      ? null
      : planters.find((planter) => String(planter.id) === selectedPlanterId) ?? null;
  const selectedPlant =
    planterPlants.find((plant) => plant.slug === selectedPlantSlug) ?? null;
  const nextPlant = getNextPlant(planterPlants, selectedPlantSlug);
  const isLogDateLocked = savedPhotos.length > 0 || draftLog !== null;
  const analysisStatus = currentAnalysis?.status ?? plantDetail?.analysis_status ?? null;
  const isAnalysisRunning = analysisStatus === "pending" || analysisStatus === "running";

  const firstFollowupQuestion = useMemo(() => {
    const analysisQuestion = normalizeFollowupQuestion(currentAnalysis?.follow_up_questions?.[0]);
    if (analysisQuestion) {
      return analysisQuestion;
    }

    if (!plantDetail?.follow_up_questions[0]) {
      return null;
    }

    return {
      question: plantDetail.follow_up_questions[0],
      options: [],
    };
  }, [currentAnalysis?.follow_up_questions, plantDetail?.follow_up_questions]);

  const review: PlantPhotoReview | null = useMemo(
    () =>
      plantDetail
        ? buildPlantPhotoReview({
            analysis: currentAnalysis,
            analysisId: currentAnalysisId,
            analysisStatus,
            plant: {
              ...plantDetail,
              follow_up_questions: firstFollowupQuestion ? [firstFollowupQuestion.question] : [],
            },
            savedPhotoCount: savedPhotos.length,
            plantLogCount,
          })
        : null,
    [
      analysisStatus,
      currentAnalysis,
      currentAnalysisId,
      firstFollowupQuestion,
      plantDetail,
      plantLogCount,
      savedPhotos.length,
    ],
  );
  const showTakeAnotherPhotoCta = Boolean(plantDetail?.request_better_photo);
  const takeAnotherPhotoPrompt =
    plantDetail?.follow_up_questions[0] ??
    "כדי לדייק את הסקירה כדאי לצלם את אותו צמח מזווית נוספת.";

  const handleAnalysisUpdate = useCallback((analysis: AIAnalysisRead) => {
    setCurrentAnalysisId(analysis.id);
    setCurrentAnalysis(analysis);
  }, []);

  useEffect(() => {
    pendingPhotosRef.current = pendingPhotos;
  }, [pendingPhotos]);

  useEffect(() => {
    savedPhotosRef.current = savedPhotos;
  }, [savedPhotos]);

  useEffect(() => {
    balconyApi.getLogs().then(setAllLogs).catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      releasePendingPhotos(pendingPhotosRef.current);
    };
  }, []);

  useEffect(() => {
    if (!selectedPlanterId && plants[0]) {
      setSelectedPlanterId(planterGroupId(plants[0]));
    }
  }, [plants, selectedPlanterId]);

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
      setCurrentAnalysisId(null);
      setCurrentAnalysis(null);
      return;
    }

    if (initialPlantDetail?.slug === selectedPlantSlug) {
      setPlantDetail(initialPlantDetail);
      setCurrentAnalysisId(initialPlantDetail.analysis_id);
      setCurrentAnalysis(null);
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
          setCurrentAnalysisId(response.analysis_id);
          setCurrentAnalysis(null);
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
    if (!currentAnalysisId) {
      setCurrentAnalysis(null);
      return;
    }

    let cancelled = false;
    balconyApi
      .getAnalysis(currentAnalysisId)
      .then((analysis) => {
        if (!cancelled) {
          setCurrentAnalysis(analysis);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [currentAnalysisId]);

  useEffect(() => {
    immediateWateringEventIdRef.current = null;
    setDraftLog(null);
    setSavedPhotos([]);
    setLatestUploadedPhotos([]);
    setCurrentAnalysisId(null);
    setCurrentAnalysis(null);
    setPlantLogCount(0);
    setFollowupAnswerDraft("");
    setFollowupError(null);
    setOptionalNote("");
    setEventTags([]);
    setWatered(false);
    setRecordTemperature(false);
    setTemperatureValue("");
    setSavedLog(null);
    setFlowError(null);
    setFlowMessage(null);
    setLastUploadReceipt(null);
    setPendingPhotos((current) => {
      releasePendingPhotos(current);
      return [];
    });
  }, [selectedPlanterId, selectedPlantSlug]);

  function clearPendingBatch(batchIds: string[]) {
    setPendingPhotos((current) => {
      const releaseTargets = current.filter((photo) => batchIds.includes(photo.id));
      const remaining = current.filter((photo) => !batchIds.includes(photo.id));
      releasePendingPhotos(releaseTargets);
      return remaining;
    });
  }

  function toggleEventTag(tag: LogEventTag) {
    setEventTags((current) =>
      current.includes(tag)
        ? current.filter((value) => value !== tag)
        : [...current, tag],
    );
  }

  async function handleWateringToggle() {
    const newWatered = !watered;
    setWatered(newWatered);

    if (!selectedPlant) return;

    if (newWatered) {
      try {
        const event = await balconyApi.createWateringEvent({
          plant_id: selectedPlant.id,
          date: logDate,
          watered: true,
          notes: null,
        });
        immediateWateringEventIdRef.current = event.id;
      } catch {
        // silently fail — watering will still be recorded on submit
      }
    } else {
      if (immediateWateringEventIdRef.current !== null) {
        try {
          await balconyApi.deleteWateringEvent(immediateWateringEventIdRef.current);
        } catch {}
        immediateWateringEventIdRef.current = null;
      }
    }
  }

  async function uploadAndReview(batch: PendingPhoto[]) {
    if (!plantDetail || !selectedPlant) {
      setFlowError("צריך לבחור צמח לפני שמצרפים תמונה.");
      clearPendingBatch(batch.map((photo) => photo.id));
      return;
    }

    setFlowError(null);
    setFlowMessage(null);
    setSavedLog(null);
    setIsReviewing(true);

    try {
      const uploaded = await balconyApi.uploadPhotos({
        capture_date: logDate,
        files: batch.map((photo) => photo.file),
        plant_id: plantDetail.id,
        planter_id: selectedPlant.planter_id ?? undefined,
        view_type: batch.length > 1 ? "multi" : "review",
      });
      const uploadedAnalysisId =
        uploaded.find((photo) => photo.analysis_id !== null)?.analysis_id ?? null;

      const [freshPlant, logs, uploadedAnalysis] = await Promise.all([
        balconyApi.getPlant(selectedPlant.slug),
        balconyApi.getLogs(),
        uploadedAnalysisId
          ? balconyApi.getAnalysis(uploadedAnalysisId).catch(() => null)
          : Promise.resolve(null),
      ]);
      const resolvedAnalysisId = uploadedAnalysisId ?? freshPlant.analysis_id ?? null;
      let resolvedAnalysis = uploadedAnalysis;
      if (!resolvedAnalysis && resolvedAnalysisId) {
        resolvedAnalysis = await balconyApi.getAnalysis(resolvedAnalysisId).catch(() => null);
      }

      const mergedPhotos = mergePhotos(savedPhotosRef.current, uploaded);
      const logsForPlant = logs.filter((item) =>
        item.plants.some((plant) => plant.slug === selectedPlant.slug),
      ).length;

      setAllLogs(logs);
      setPlantDetail(freshPlant);
      setCurrentAnalysisId(resolvedAnalysisId);
      setCurrentAnalysis(resolvedAnalysis);
      setSavedPhotos(mergedPhotos);
      setLatestUploadedPhotos(uploaded);
      savedPhotosRef.current = mergedPhotos;
      setPlantLogCount(logsForPlant);
      setFollowupAnswerDraft("");
      setFollowupError(null);
      setLastUploadReceipt({
        batchPhotoCount: uploaded.length,
        plantName: freshPlant.name_he,
        totalPhotoCount: mergedPhotos.length,
        uploadedAt: new Date().toISOString(),
      });
      clearPendingBatch(batch.map((photo) => photo.id));
      setFlowMessage(
        uploaded.length > 1
          ? `${uploaded.length} תמונות נשמרו עבור ${freshPlant.name_he}.`
          : `התמונה נשמרה עבור ${freshPlant.name_he}.`,
      );
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : "לא הצלחנו לשמור את התמונות.");
    } finally {
      setIsReviewing(false);
    }
  }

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
    void uploadAndReview(nextPhotos);
  }

  function handleTakeAnotherPhotoSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    addPendingPhotos(files, "camera");
    event.target.value = "";
  }

  function openTakeAnotherPhotoPicker() {
    if (isReviewing || isFinalizing || !selectedPlant) {
      return;
    }
    takeAnotherPhotoInputRef.current?.click();
  }

  async function handleContinue() {
    if (!plantDetail || !selectedPlant) {
      setFlowError("צריך לבחור צמח לפני שמסיימים את הבדיקה.");
      return;
    }

    const photoIds = savedPhotosRef.current.map((photo) => photo.id);
    if (!photoIds.length) {
      setFlowError("צריך לשמור לפחות תמונה אחת לשרת לפני שממשיכים.");
      return;
    }

    if (!review?.readyToContinue) {
      setFlowError("לפני השליחה צריך להשלים את הפעולה היחידה שמופיעה למעלה.");
      return;
    }

    setFlowError(null);
    setFlowMessage(null);
    setIsFinalizing(true);

    try {
      const normalizedTemperature = temperatureValue.trim();
      const parsedTemperature = normalizedTemperature
        ? Number.parseInt(normalizedTemperature, 10)
        : Number.NaN;
      const temperatureToSave =
        recordTemperature && !Number.isNaN(parsedTemperature) ? parsedTemperature : null;

      if (recordTemperature) {
        if (!normalizedTemperature) {
          throw new Error("אם מדדת טמפרטורה, צריך להזין את הערך לפני השליחה.");
        }

        if (Number.isNaN(parsedTemperature) || parsedTemperature < -10 || parsedTemperature > 70) {
          throw new Error("ערך הטמפרטורה צריך להיות מספר סביר בין ‎-10 ל-70.");
        }
      }

      const noteLines = [
        optionalNote.trim() || null,
        temperatureToSave !== null
          ? `טמפרטורה שנמדדה: ${temperatureToSave}°C`
          : null,
      ].filter(Boolean);

      const baseLogPayload = {
        date: logDate,
        summary: `בדיקה חדשה עבור ${plantDetail.name_he}`,
        user_notes: noteLines.length ? noteLines.join("\n") : null,
        event_tags: eventTags,
        temperature_c: temperatureToSave,
        completion_status: "done",
        plant_ids: [selectedPlant.id],
        photo_ids: photoIds,
      };
      const updatedLog = draftLog
        ? await balconyApi.updateLog(draftLog.id, baseLogPayload)
        : await balconyApi.createLog(baseLogPayload);

      if (watered && immediateWateringEventIdRef.current === null) {
        await balconyApi.createWateringEvent({
          date: logDate,
          plant_id: plantDetail.id,
          planter_id: selectedPlant.planter_id ?? undefined,
          daily_log_id: updatedLog.id,
          watered: true,
          until_runoff: false,
          notes:
            optionalNote.trim() || `השקיה עודכנה מתוך בדיקה עבור ${plantDetail.name_he}`,
        });
      }
      immediateWateringEventIdRef.current = null;

      setSavedLog(updatedLog);
      setDraftLog(updatedLog);
      setLastSubmissionReceipt({
        photoCount: updatedLog.photo_count,
        plantName: plantDetail.name_he,
        sentAt: new Date().toISOString(),
        nextPlantName: nextPlant?.name_he ?? null,
        temperatureC: temperatureToSave,
        watered,
      });
      setLastUploadReceipt(null);

      if (nextPlant) {
        setSelectedPlantSlug(nextPlant.slug);
        setPlantDetail(null);
        setPendingPhotos((current) => {
          releasePendingPhotos(current);
          return [];
        });
        setSavedPhotos([]);
        setLatestUploadedPhotos([]);
        setLastUploadReceipt(null);
        setWatered(false);
        setOptionalNote("");
        setEventTags([]);
        setFollowupAnswerDraft("");
        setFollowupError(null);
        setTemperatureValue("");
        setRecordTemperature(false);
        setSavedLog(null);
        setFlowError(null);
        setFlowMessage(`עוברים ל${nextPlant.name_he}`);
      } else {
        setFlowMessage("נשלח. סיימת את כל הצמחים באדנית הזו.");
      }
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : "לא הצלחנו לסיים את הבדיקה.");
    } finally {
      setIsFinalizing(false);
    }
  }

  async function handleSubmitFollowupAnswer() {
    if (!currentAnalysis || !firstFollowupQuestion || isSubmittingFollowup) {
      return;
    }

    const answerText = followupAnswerDraft.trim();
    if (!answerText) {
      return;
    }

    setFollowupError(null);
    setFlowError(null);
    setIsSubmittingFollowup(true);

    try {
      const updatedAnalysis = await balconyApi.submitFollowupAnswer(currentAnalysis.id, {
        question_text: firstFollowupQuestion.question,
        answer_text: answerText,
      });
      setCurrentAnalysisId(updatedAnalysis.id);
      setCurrentAnalysis(updatedAnalysis);
      setFollowupAnswerDraft("");
      setFlowMessage("התשובה נשמרה. מעדכנים עכשיו את הסקירה לפי המידע החדש.");
    } catch (error) {
      setFollowupError(error instanceof Error ? error.message : "לא הצלחנו לשלוח את התשובה.");
    } finally {
      setIsSubmittingFollowup(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 overflow-x-hidden sm:space-y-5">
      {currentAnalysisId && review?.state === "waiting_analysis" ? (
        <AnalysisPoller
          analysisId={currentAnalysisId}
          onUpdate={handleAnalysisUpdate}
          refreshOnDone={false}
        />
      ) : null}

      <section className="space-y-3">
        <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted sm:text-sm">
          {selectedPlanter?.name ?? (selectedPlanterId === STANDALONE_PLANTER_ID ? "ללא אדנית" : "בחר אדנית")} · {selectedPlant?.name_he ?? "בחר צמח"}
        </p>
        <h1 className="font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
          בדיקה חדשה לצמח
        </h1>
        <p className="max-w-3xl text-base leading-7 text-on-surface-muted">
          בוחרים צמח, מצלמים, מקבלים משוב מיידי על מה שחסר, ושולחים רק כשאין עוד פעולה
          נדרשת.
        </p>
      </section>

      {lastSubmissionReceipt ? (
        <section className="white-card rounded-[14px] border border-secondary/20 p-4 shadow-paper sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-secondary">הדוח נשלח ונשמר</p>
              <h2 className="font-headline text-2xl font-extrabold text-on-surface sm:text-3xl">
                {lastSubmissionReceipt.plantName}
              </h2>
              <p className="text-sm leading-6 text-on-surface-muted">
                {lastSubmissionReceipt.photoCount === 1
                  ? "צילום אחד נשמר ונשלח כחלק מהבדיקה."
                  : `${lastSubmissionReceipt.photoCount} צילומים נשמרו ונשלחו כחלק מהבדיקה.`}
              </p>
            </div>

            <div className="rounded-[1.2rem] bg-white/75 px-4 py-3 text-sm shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]">
              <p className="font-semibold text-on-surface">
                {lastSubmissionReceipt.nextPlantName
                  ? `ממשיכים אל ${lastSubmissionReceipt.nextPlantName}`
                  : "האדנית הזו הושלמה"}
              </p>
              <p className="mt-1 text-on-surface-muted">
                {formatHebrewDay(logDate)} ·{" "}
                {new Date(lastSubmissionReceipt.sentAt).toLocaleTimeString("he-IL", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-white/80 px-3 py-1.5 font-semibold text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.42)]">
              <Icon className="ml-1 inline text-base" name="check_circle" />
              דוח נשמר
            </span>
            <span className="rounded-full bg-white/80 px-3 py-1.5 font-semibold text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.42)]">
              <Icon className="ml-1 inline text-base" name="photo_camera" />
              {lastSubmissionReceipt.photoCount === 1
                ? "צילום אחד"
                : `${lastSubmissionReceipt.photoCount} צילומים`}
            </span>
            {lastSubmissionReceipt.watered ? (
              <span className="rounded-full bg-white/80 px-3 py-1.5 font-semibold text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.42)]">
                <Icon className="ml-1 inline text-base" name="water_drop" />
                סומנה השקיה
              </span>
            ) : null}
            {lastSubmissionReceipt.temperatureC !== null ? (
              <span className="rounded-full bg-white/80 px-3 py-1.5 font-semibold text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.42)]">
                <Icon className="ml-1 inline text-base" name="device_thermostat" />
                {lastSubmissionReceipt.temperatureC}°C
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {isReviewing && (
        <section className="rounded-[1.35rem] border border-secondary/20 bg-secondary/10 px-4 py-3 text-sm font-semibold text-secondary animate-pulse">
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4 animate-spin" name="sync" />
            {flowMessage || "מנתחים את התמונות..."}
          </div>
        </section>
      )}

      {flowMessage && !isReviewing && (
        <section className="rounded-[1.35rem] border border-secondary/20 bg-secondary/10 px-4 py-3 text-sm font-semibold text-secondary">
          {flowMessage}
        </section>
      )}

      {flowError ? (
        <section className="rounded-[1.35rem] border border-caution/25 bg-caution/10 px-4 py-3 text-sm font-semibold text-caution">
          {flowError}
        </section>
      ) : null}

      <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
        <p className="text-sm font-semibold text-on-surface-muted">1. תאריך הבדיקה</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            className="studio-field w-full max-w-[200px]"
            disabled={isLogDateLocked}
            max={TODAY}
            onChange={(e) => setLogDate(e.target.value)}
            title={isLogDateLocked ? "לא ניתן לשנות תאריך לאחר שהצילום הראשון נשמר" : undefined}
            type="date"
            value={logDate}
          />
          {logDate !== TODAY ? (
            <span className="text-sm font-semibold text-caution">
              {formatHebrewDay(logDate)} · בדיקה רטרואקטיבית
            </span>
          ) : (
            <span className="text-sm text-on-surface-muted">{formatHebrewDay(logDate)}</span>
          )}
        </div>
        {(() => {
          const existing = allLogs.filter((log) => log.date === logDate && !isLogDateLocked);
          return existing.length > 0 ? (
            <p className="mt-3 text-sm font-semibold text-caution">
              <Icon className="ml-1 inline text-base" name="info" />
              {existing.length === 1
                ? "קיימת כבר בדיקה אחת לתאריך הזה. תוסף כבדיקה נוספת."
                : `קיימות כבר ${existing.length} בדיקות לתאריך הזה. תוסף כבדיקה נוספת.`}
            </p>
          ) : null;
        })()}
        {isLogDateLocked ? (
          <p className="mt-3 text-xs text-on-surface-muted">
            תאריך נעול לאחר שמירת הצילום הראשון.
          </p>
        ) : null}
      </section>

      <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
        <p className="text-sm font-semibold text-on-surface-muted">2. בחר אדנית</p>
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
          {plants.some((plant) => plant.planter_id === null) ? (
            <button
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition",
                selectedPlanterId === STANDALONE_PLANTER_ID
                  ? "bg-terracotta text-white shadow-paper"
                  : "bg-surface-plain text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]",
              )}
              onClick={() => setSelectedPlanterId(STANDALONE_PLANTER_ID)}
              type="button"
            >
              ללא אדנית
            </button>
          ) : null}
        </div>
      </section>

      <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
        <p className="text-sm font-semibold text-on-surface-muted">3. בחר צמח</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {planterPlants.map((plant) => (
            <button
              key={plant.slug}
              className={cn(
                "rounded-[1.2rem] p-4 text-right transition",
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

      {planterPlants.length > 1 && selectedPlantSlug && (
        <div className="flex items-center gap-2 text-sm text-on-surface-muted">
          <Icon name="format_list_numbered" />
          <span>
            צמח {planterPlants.findIndex(p => p.slug === selectedPlantSlug) + 1} מתוך {planterPlants.length}
          </span>
        </div>
      )}

      <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-on-surface-muted">4. הערות ואירועים</p>
            <h2 className="mt-2 font-headline text-xl font-extrabold md:text-2xl">
              מה קרה סביב הבדיקה הזו?
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-on-surface-muted">
              הערה חופשית ואירועי טיפול נשמרים יחד עם היומן ונכנסים גם להקשר של ניתוח ה-AI
              עבור הצילום הבא.
            </p>
          </div>
          <div className="rounded-[1.2rem] bg-surface-plain px-4 py-3 text-sm shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]">
            <p className="font-semibold text-on-surface">
              {eventTags.length === 0 ? "בלי אירועים מסומנים" : `${eventTags.length} אירועים סומנו`}
            </p>
            <p className="mt-1 text-on-surface-muted">אפשר לעדכן לפני הצילום הראשון.</p>
          </div>
        </div>

        <label className="mt-5 block">
          <span className="text-sm font-semibold text-on-surface-muted">הערה חופשית ליומן</span>
          <textarea
            className="studio-field studio-textarea mt-3 min-h-[144px]"
            onChange={(event) => setOptionalNote(event.target.value)}
            onFocus={(e) => e.target.scrollIntoView({ behavior: "smooth", block: "center" })}
            placeholder="למשל: הוספתי דשן נוזלי, העברתי את העציץ הצידה כי היה חם, או ראיתי כתמים חדשים על העלים."
            value={optionalNote}
          />
        </label>

        <div className="mt-5">
          <p className="text-sm font-semibold text-on-surface-muted">אירועי טיפול חד-פעמיים</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {LOG_EVENT_OPTIONS.map((option) => {
              const active = eventTags.includes(option.value);
              return (
                <button
                  key={option.value}
                  className={cn(
                    "rounded-[1.2rem] p-4 text-right transition",
                    active
                      ? "bg-tertiary/12 text-primary shadow-[inset_0_0_0_1px_rgba(196,81,14,0.22)]"
                      : "paper-soft text-on-surface",
                  )}
                  onClick={() => toggleEventTag(option.value)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{option.label}</p>
                      <p className="mt-1 text-sm leading-6 text-on-surface-muted">{option.hint}</p>
                    </div>
                    <span
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-full",
                        active ? "bg-terracotta text-white" : "bg-surface text-on-surface-muted",
                      )}
                    >
                      <Icon name={active ? "check" : "local_florist"} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-on-surface-muted">5. צלם עכשיו</p>
            <h2 className="mt-2 font-headline text-xl font-extrabold md:text-2xl">
              התמונה נשמרת ונבדקת מיד
            </h2>
            <p className="mt-2 text-sm leading-6 text-on-surface-muted">
              כל צילום נשמר בשרת, חוזר מיד למסך, ומפעיל סקירה ראשונית. צילום נוסף, אם תרצה
              לצלם שוב, מצטרף לבדיקה ולא מוחק את הצילום הקודם.
            </p>
          </div>
          {selectedPlant ? (
            <div className="rounded-[1.2rem] bg-surface-plain px-4 py-3 text-sm shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]">
              <p className="font-semibold">{selectedPlant.name_he}</p>
              <p className="mt-1 text-on-surface-muted">
                {selectedPlanter?.name ?? (selectedPlant.planter_name ?? "ללא אדנית")}
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-5 rounded-[1.35rem] bg-surface p-4">
          <p className="mb-3 text-xs text-on-surface-muted">
            <Icon className="ml-1 inline text-sm" name="calendar_today" />
            תאריך צילום:{" "}
            <span className="font-semibold">{formatHebrewDay(logDate)}</span>
            {logDate !== TODAY ? " · בדיקה רטרואקטיבית" : ""}
          </p>
          <PhotoCaptureActions
            cameraLabel={isReviewing ? "שומר ומנתח..." : "צלם עכשיו"}
            className="w-full"
            disabled={isReviewing || isFinalizing || !selectedPlant}
            galleryLabel="בחר מהגלריה"
            helperText="בטלפון אפשר לצלם שוב ושוב. כל צילום חדש מתווסף מיד לבדיקה של אותו צמח."
            onSelect={addPendingPhotos}
          />
        </div>

        {pendingPhotos.length > 0 ? (
          <div className="mt-4 rounded-[1.35rem] border border-primary/10 bg-primary/[0.04] p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold text-primary">
                {isReviewing ? "שומר ומנתח עכשיו" : "ממתין לשמירה"}
              </p>
              <span className="text-sm text-on-surface-muted">{pendingPhotos.length} תמונות</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {pendingPhotos.map((photo) => (
                <div key={photo.id} className="overflow-hidden rounded-[1.15rem] bg-surface-plain">
                  <img
                    alt={photo.file.name}
                    className="aspect-square w-full object-cover"
                    src={photo.previewUrl}
                  />
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-semibold">{photo.file.name}</p>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      {photo.source === "camera" ? "מצלמה" : "גלריה"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {savedPhotos.length > 0 ? (
          <div className="mt-4 space-y-3">
            {lastUploadReceipt ? (
              <div className="rounded-[1.35rem] border border-secondary/25 bg-secondary/10 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-secondary">הצילום נשמר לשרת</p>
                    <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                      {lastUploadReceipt.plantName} עודכן מיד, והסקירה הראשונית כבר מוכנה
                      להמשך.
                    </p>
                    <p className="mt-2 text-xs text-on-surface-muted">
                      {lastUploadReceipt.totalPhotoCount === lastUploadReceipt.batchPhotoCount
                        ? "זה כל מה ששמור כרגע בטיוטה הזו."
                        : `בסך הכול שמורים ${lastUploadReceipt.totalPhotoCount} צילומים בטיוטה הזו.`}
                    </p>
                  </div>
                  <div className="rounded-[1.15rem] bg-white/75 px-4 py-3 text-sm shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)]">
                    <p className="font-semibold text-on-surface">
                      {lastUploadReceipt.batchPhotoCount === 1
                        ? "צילום אחד נשמר עכשיו"
                        : `${lastUploadReceipt.batchPhotoCount} צילומים נשמרו עכשיו`}
                    </p>
                    <p className="mt-1 text-on-surface-muted">
                      {new Date(lastUploadReceipt.uploadedAt).toLocaleTimeString("he-IL", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">הצילומים שנשמרו עכשיו</p>
              <span className="text-sm text-on-surface-muted">
                {latestUploadedPhotos.length === 1
                  ? "תמונה אחת"
                  : `${latestUploadedPhotos.length} תמונות`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {latestUploadedPhotos.map((photo) => (
                <div key={photo.id} className="overflow-hidden rounded-[1.15rem] bg-surface-plain">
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
                      {formatHebrewDay(photo.capture_date ?? logDate)}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-muted">נשמר לשרת</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-on-surface-muted">6. סקירה ראשונית</p>
            <h2 className="mt-2 font-headline text-xl font-extrabold md:text-2xl">
              סקירת AI מיידית לפי הצילום האחרון
            </h2>
          </div>
          {selectedPlant ? (
            <StatusPill status={selectedPlant.status as HealthStatus} />
          ) : null}
        </div>

        <div className="mt-5 space-y-4">
          <div className="assistant-wash rounded-[1.35rem] p-4">
            <p className="font-semibold text-caution">
              {review?.headline ?? "כשתישמר תמונה תופיע כאן ההנחיה הבאה."}
            </p>
            <p className="mt-2 text-sm leading-6 text-on-surface">
              {review?.summary ??
                "הבדיקה המיידית תסתכל על מצב הצמח, ההשקיה האחרונה, התמונות שכבר נשמרו, וההיסטוריה שלו."}
            </p>
          </div>

          {showTakeAnotherPhotoCta ? (
            <div className="rounded-[1.35rem] border border-primary/20 bg-primary/[0.05] p-4">
              <p className="font-semibold text-primary">נדרשת זווית נוספת לדיוק הניתוח</p>
              <p className="mt-2 text-sm leading-6 text-on-surface">{takeAnotherPhotoPrompt}</p>
              <Button
                className="mt-4 w-full sm:w-auto"
                disabled={isReviewing || isFinalizing || !selectedPlant}
                onClick={openTakeAnotherPhotoPicker}
              >
                <Icon name="photo_camera" />
                צלם זווית נוספת
              </Button>
              <input
                ref={takeAnotherPhotoInputRef}
                accept="image/*"
                capture="environment"
                className="sr-only"
                disabled={isReviewing || isFinalizing || !selectedPlant}
                onChange={handleTakeAnotherPhotoSelect}
                type="file"
              />
            </div>
          ) : null}

          {review?.state === "needs_more_photos" ? (
            <div className="rounded-[1.35rem] bg-surface-plain p-4">
              <p className="font-semibold">הפעולה הבאה</p>
              <div className="mt-3 space-y-3">
                {review.requestedPhotos.map((item) => (
                  <div key={item} className="flex gap-3 text-sm leading-6 text-on-surface-muted">
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" />
                    <p>{item}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {review?.state === "needs_context" && review.followUpQuestion ? (
            <InlineFollowupQuestionPanel
              answer={followupAnswerDraft}
              error={followupError}
              isRefreshing={isAnalysisRunning}
              isSubmitting={isSubmittingFollowup}
              onAnswerChange={(value) => {
                setFollowupAnswerDraft(value);
                setFollowupError(null);
              }}
              onSubmit={() => {
                void handleSubmitFollowupAnswer();
              }}
              options={firstFollowupQuestion?.options ?? []}
              question={review.followUpQuestion}
            />
          ) : null}

          {review?.state === "waiting_analysis" ? (
            <div className="rounded-[1.35rem] border border-secondary/20 bg-secondary/10 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-secondary">
                <span className="h-2 w-2 rounded-full bg-secondary animate-pulse" />
                הניתוח עדיין רץ ברקע
              </div>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                אפשר להמשיך לערוך הערות ואירועים תוך כדי. ברגע שהתוצאה תהיה מוכנה, הסקירה כאן
                תתעדכן אוטומטית.
              </p>
            </div>
          ) : null}

          {review?.state === "analysis_error" ? (
            <div className="rounded-[1.35rem] border border-caution/25 bg-caution/10 p-4">
              <p className="font-semibold text-caution">ניתוח התמונה לא הושלם</p>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">{review.summary}</p>
            </div>
          ) : null}

          {review?.state === "ready" && !showTakeAnotherPhotoCta ? (
            <div className="rounded-[1.35rem] border border-secondary/20 bg-secondary/10 p-4">
              <p className="font-semibold text-secondary">צילום אחד מספיק כרגע</p>
              <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                הסקירה הראשונית הושלמה על סמך מה שצילמת עכשיו. אפשר לשלוח מיד, או להוסיף עוד
                צילום אם תרצה עוד הקשר.
              </p>
            </div>
          ) : null}

          <div className="rounded-[1.35rem] bg-surface-plain p-4">
            <p className="font-semibold">הקשר שנלקח בחשבון</p>
            <div className="mt-3 max-h-64 space-y-3 overflow-y-auto text-sm leading-6 text-on-surface-muted">
              {(review?.contextNotes ?? []).map((item) => (
                <div key={item} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-secondary" />
                  <p>{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
        <p className="text-sm font-semibold text-on-surface-muted">7. שליחה וסיום</p>

        <div className="mt-4 rounded-[1.35rem] bg-surface-plain p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-on-surface">מה עוד עודכן עכשיו?</p>
              <p className="mt-1 text-sm leading-6 text-on-surface-muted">
                אפשר לסמן פעולות שביצעת תוך כדי הבדיקה. רק מה שסימנת יישמר.
              </p>
            </div>
            {nextPlant ? (
              <p className="text-sm font-semibold text-primary">
                אחרי השליחה נעבור אוטומטית אל {nextPlant.name_he}
              </p>
            ) : (
              <p className="text-sm font-semibold text-primary">אחרי השליחה נסיים את האדנית הזו</p>
            )}
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <button
              className={cn(
                "rounded-[1.2rem] p-4 text-right transition",
                watered
                  ? "bg-tertiary/12 text-primary shadow-[inset_0_0_0_1px_rgba(196,81,14,0.22)]"
                  : "paper-soft text-on-surface",
              )}
              onClick={() => { void handleWateringToggle(); }}
              type="button"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">השקיתי את הצמח</p>
                  <p className="mt-1 text-sm leading-6 text-on-surface-muted">
                    סמן רק אם ביצעת עכשיו השקיה ידנית בפועל.
                  </p>
                </div>
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full",
                    watered ? "bg-terracotta text-white" : "bg-surface text-on-surface-muted",
                  )}
                >
                  <Icon name={watered ? "check" : "water_drop"} />
                </span>
              </div>
            </button>

            <button
              className={cn(
                "rounded-[1.2rem] p-4 text-right transition",
                recordTemperature
                  ? "bg-tertiary/12 text-primary shadow-[inset_0_0_0_1px_rgba(196,81,14,0.22)]"
                  : "paper-soft text-on-surface",
              )}
              onClick={() =>
                setRecordTemperature((current) => {
                  if (current) {
                    setTemperatureValue("");
                  }
                  return !current;
                })
              }
              type="button"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">מדדתי טמפרטורה</p>
                  <p className="mt-1 text-sm leading-6 text-on-surface-muted">
                    אם מדדת עכשיו ערך אמיתי, אפשר לשמור אותו יחד עם הבדיקה.
                  </p>
                </div>
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full",
                    recordTemperature
                      ? "bg-terracotta text-white"
                      : "bg-surface text-on-surface-muted",
                  )}
                >
                  <Icon name={recordTemperature ? "check" : "device_thermostat"} />
                </span>
              </div>
            </button>
          </div>

          {recordTemperature ? (
            <label className="mt-4 block">
              <span className="text-sm font-semibold text-on-surface-muted">
                טמפרטורה שנמדדה
              </span>
              <div className="mt-3 flex items-end gap-3">
                <input
                  className="studio-field"
                  inputMode="numeric"
                  onChange={(event) => setTemperatureValue(event.target.value)}
                  placeholder="למשל 29"
                  type="number"
                  value={temperatureValue}
                />
                <span className="pb-3 text-sm font-semibold text-on-surface-muted">°C</span>
              </div>
            </label>
          ) : null}
        </div>

        {review?.readyToContinue ? (
          <div className="mt-4 rounded-[1.35rem] border border-secondary/25 bg-secondary/10 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-secondary">הדוח מוכן לשליחה</p>
                <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                  הצילום נשמר, הסקירה הושלמה, וכל מה שסימנת כאן יצורף לדוח הזה.
                </p>
              </div>
              <span className="rounded-full bg-white/80 px-3 py-1.5 text-sm font-semibold text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.42)]">
                <Icon className="ml-1 inline text-base" name="check_circle" />
                מוכן לשליחה
              </span>
            </div>
          </div>
        ) : null}

        <div className="mt-4 hidden flex-col gap-3 sm:flex sm:flex-row">
          <Button
            className="w-full sm:w-auto"
            disabled={isFinalizing || savedPhotos.length === 0 || !review?.readyToContinue}
            onClick={handleContinue}
          >
            <Icon name={nextPlant ? "send" : "check_circle"} />
            {isFinalizing ? "שולח..." : nextPlant ? "שלח את הדוח" : "סיום ושליחה"}
          </Button>
          <Button className="w-full sm:w-auto" href="/logs" variant="secondary">
            <Icon name="menu_book" />
            פתח יומן
          </Button>
        </div>

        {!review?.readyToContinue ? (
          <p className="mt-3 text-sm text-on-surface-muted">
            {review?.state === "needs_context"
              ? "לפני השליחה צריך להשיב על השאלה שמופיעה בסקירה."
              : review?.state === "waiting_analysis"
                ? "הצילום נשמר, וכרגע מחכים שהניתוח יסתיים לפני שליחה לצמח הבא."
              : "קודם צריך לשמור צילום אחד כדי לשלוח."}
          </p>
        ) : null}

        {savedLog ? (
          <div className="mt-5 rounded-[1.35rem] border border-secondary/25 bg-secondary/10 p-4">
            <p className="font-semibold text-secondary">הבדיקה נשלחה ונשמרה</p>
            <p className="mt-2 text-sm leading-6 text-on-surface-muted">
              {savedLog.summary} · {formatHebrewDay(savedLog.date)}
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              {savedLog && !nextPlant && (
                <Button href="/dashboard">
                  <Icon name="home" />
                  חזרה לדשבורד
                </Button>
              )}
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
      </section>

      {/* Mobile action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-surface/95 px-4 pb-3 pt-3 backdrop-blur sm:hidden" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
        <Button
          className="w-full"
          disabled={isFinalizing || savedPhotos.length === 0 || !review?.readyToContinue}
          onClick={handleContinue}
        >
          <Icon name={nextPlant ? "send" : "check_circle"} />
          {isFinalizing ? "שולח..." : nextPlant ? "המשך לצמח הבא" : "סיום ושליחה"}
        </Button>
      </div>
      {/* Spacer so content isn't hidden behind the fixed bar */}
      <div className="h-20 sm:hidden" />
    </div>
  );
}
