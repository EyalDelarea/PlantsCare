"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { balconyApi } from "@/lib/api";
import { formatHebrewDate } from "@/lib/utils";

interface PlantedAtEditorProps {
  initialPlantedAt: string | null;
  plantSlug: string;
}

const TODAY = new Date().toISOString().slice(0, 10);

export function PlantedAtEditor({
  initialPlantedAt,
  plantSlug,
}: PlantedAtEditorProps) {
  const [plantedAt, setPlantedAt] = useState(initialPlantedAt);
  const [draftValue, setDraftValue] = useState(initialPlantedAt ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const normalizedDraft = draftValue || null;
  const isDirty = normalizedDraft !== plantedAt;

  async function save(nextValue: string | null) {
    setIsSaving(true);
    setError(null);
    setMessage(null);

    try {
      const updated = await balconyApi.updatePlant(plantSlug, {
        planted_at: nextValue,
      });
      setPlantedAt(updated.planted_at);
      setDraftValue(updated.planted_at ?? "");
      setMessage(updated.planted_at ? "תאריך השתילה נשמר." : "תאריך השתילה הוסר.");
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "לא הצלחנו לשמור את תאריך השתילה.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleSave() {
    if (!isDirty) {
      return;
    }

    if (draftValue && draftValue > TODAY) {
      setMessage(null);
      setError("תאריך שתילה לא יכול להיות בעתיד.");
      return;
    }

    void save(normalizedDraft);
  }

  function handleClear() {
    if (!plantedAt) {
      return;
    }

    void save(null);
  }

  return (
    <div className="mt-6 rounded-[1.4rem] bg-surface-plain p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">תאריך שתילה</p>
          <p className="mt-2 font-semibold">
            {plantedAt ? `נשתל ב־${formatHebrewDate(plantedAt)}` : "עדיין לא הוגדר תאריך שתילה."}
          </p>
          <p className="mt-1 text-sm leading-6 text-on-surface-muted">
            נשמר כהקשר היסטורי לגיל הצמח ולניתוחי ה-AI הבאים.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 flex-1 text-sm">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-on-surface-muted">
            עדכן תאריך
          </span>
          <input
            className="w-full rounded-[0.9rem] border border-outline-soft bg-white px-3 py-2.5 text-sm text-on-surface outline-none transition focus:border-primary"
            max={TODAY}
            onChange={(event) => {
              setDraftValue(event.target.value);
              setError(null);
              setMessage(null);
            }}
            type="date"
            value={draftValue}
          />
        </label>

        <Button
          className="sm:min-w-[110px]"
          disabled={!isDirty || isSaving}
          onClick={handleSave}
          variant="secondary"
        >
          {isSaving ? "שומר..." : "שמור"}
        </Button>

        {plantedAt ? (
          <Button className="sm:min-w-[110px]" disabled={isSaving} onClick={handleClear} variant="ghost">
            נקה
          </Button>
        ) : null}
      </div>

      {message ? (
        <p className="mt-3 text-sm font-semibold text-secondary">{message}</p>
      ) : null}
      {error ? <p className="mt-3 text-sm font-semibold text-caution">{error}</p> : null}
    </div>
  );
}
