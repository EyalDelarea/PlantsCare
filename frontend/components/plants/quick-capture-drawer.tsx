"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { balconyApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { PlantDetailRead } from "@/lib/types";

interface QuickCaptureDrawerProps {
  plant: PlantDetailRead;
  open: boolean;
  onClose: () => void;
}

export function QuickCaptureDrawer({ plant, open, onClose }: QuickCaptureDrawerProps) {
  const [photos, setPhotos] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [watered, setWatered] = useState(false);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset state when drawer closes
  useEffect(() => {
    if (!open) {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
      setPhotos([]);
      setPreviewUrls([]);
      setWatered(false);
      setNote("");
      setShowNote(false);
      setSubmitting(false);
      setDone(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviewUrls((prev) => [...prev, ...urls]);
    setPhotos((prev) => [...prev, ...files]);
    e.target.value = ""; // reset so same file can be re-selected
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const today = (() => {
        const d = new Date();
        const pad = (n: number) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      })();

      // Create log
      const log = await balconyApi.createLog({
        date: today,
        plant_ids: [plant.id],
        user_notes: note.trim() || undefined,
      });

      // Create watering event if watered
      if (watered) {
        await balconyApi.createWateringEvent({
          date: today,
          plant_id: plant.id,
          planter_id: plant.planter?.id ?? undefined,
          daily_log_id: log.id,
          watered: true,
        });
      }

      // Upload photos (if any)
      if (photos.length > 0) {
        await balconyApi.uploadPhotos({
          files: photos,
          plant_id: plant.id,
          daily_log_id: log.id,
          capture_date: today,
        });
      }

      setDone(true);
      setTimeout(() => {
        onClose();
        router.refresh();
      }, 1500);
    } catch (err) {
      console.error(err);
      setSubmitting(false);
    }
  }

  const canSubmit = photos.length > 0 || watered;

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 flex flex-col bg-white rounded-t-[24px] shadow-xl max-h-[92dvh]"
        style={{ direction: "rtl" }}
      >
        {/* Drag handle */}
        <div className="mx-auto mt-3 mb-1 h-1 w-10 rounded-full bg-gray-200" />

        {/* Header */}
        <div className="flex items-start justify-between px-4 py-3">
          <div>
            <p className="font-bold text-base leading-snug">{plant.name_he}</p>
            {plant.planter && (
              <p className="text-sm text-on-surface-muted mt-0.5">
                {plant.planter.name}
                {plant.location ? ` · ${plant.location}` : ""}
              </p>
            )}
          </div>
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-muted hover:bg-surface-low transition-colors"
            onClick={onClose}
            aria-label="סגור"
          >
            <Icon name="close" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="overflow-y-auto flex-1 p-4 space-y-4">
          {/* Photo capture section */}
          <div>
            {photos.length === 0 ? (
              <button
                className="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-gray-200 bg-gray-50 text-gray-400"
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="add_a_photo" className="text-3xl" />
                <span className="text-sm font-medium">הוסף תמונות</span>
              </button>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {previewUrls.map((url, i) => (
                  <img
                    key={url}
                    src={url}
                    alt={`תמונה ${i + 1}`}
                    className="h-16 w-16 shrink-0 rounded-[8px] object-cover"
                  />
                ))}
                <button
                  type="button"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[8px] border-2 border-dashed border-gray-200 bg-gray-50 text-gray-400"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="הוסף תמונה נוספת"
                >
                  <Icon name="add" className="text-xl" />
                </button>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={handleFiles}
            />
          </div>

          {/* Watering toggle */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={watered}
              onChange={(e) => setWatered(e.target.checked)}
              className="h-5 w-5 rounded accent-blue-600"
            />
            <span className="text-sm font-medium">השקיתי היום</span>
          </label>

          {/* Note field */}
          <div>
            {!showNote ? (
              <button
                type="button"
                className="text-sm font-semibold text-primary underline-offset-2 hover:underline"
                onClick={() => setShowNote(true)}
              >
                + הוסף הערה
              </button>
            ) : (
              <textarea
                className="w-full rounded-[10px] border border-gray-200 bg-gray-50 px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                rows={3}
                placeholder="הערה אופציונלית..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                autoFocus
              />
            )}
          </div>
        </div>

        {/* Sticky submit bar */}
        <div className="sticky bottom-0 bg-white border-t border-gray-100 p-4">
          <Button
            className="w-full justify-center"
            onClick={handleSubmit}
            disabled={!canSubmit || submitting || done}
          >
            {done ? (
              <>
                <Icon name="check_circle" />
                נשמר!
              </>
            ) : submitting ? (
              <>
                <Icon name="sync" className="animate-spin" />
                שולח...
              </>
            ) : (
              <>
                <Icon name="send" />
                {photos.length > 0
                  ? `שלח ${photos.length} תמונות${watered ? " + השקיה" : ""}`
                  : watered
                    ? "שמור השקיה"
                    : "שלח"}
              </>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}
