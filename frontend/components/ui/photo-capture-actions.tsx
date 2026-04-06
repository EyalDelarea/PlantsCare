"use client";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface PhotoCaptureActionsProps {
  className?: string;
  cameraLabel?: string;
  galleryLabel?: string;
  helperText?: string;
  onSelect?: (files: File[], source: "camera" | "gallery") => void;
}

export function PhotoCaptureActions({
  className,
  cameraLabel = "צלם עכשיו",
  galleryLabel = "בחר מהגלריה",
  helperText = "בטלפון הפעולה הראשית תפתח את המצלמה האחורית כברירת מחדל.",
  onSelect,
}: PhotoCaptureActionsProps) {
  function handleChange(
    event: React.ChangeEvent<HTMLInputElement>,
    source: "camera" | "gallery",
  ) {
    const files = Array.from(event.target.files ?? []);
    onSelect?.(files, source);
    event.target.value = "";
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[0.45rem] bg-terracotta px-4 py-3 text-sm font-semibold text-white shadow-paper transition hover:shadow-mellow hover:brightness-[1.02]">
          <input
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(event) => handleChange(event, "camera")}
            type="file"
          />
          <Icon name="photo_camera" />
          {cameraLabel}
        </label>

        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[0.45rem] bg-surface-plain px-4 py-3 text-sm font-semibold text-primary shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)] transition hover:bg-surface-low">
          <input
            accept="image/*"
            className="sr-only"
            multiple
            onChange={(event) => handleChange(event, "gallery")}
            type="file"
          />
          <Icon name="upload" />
          {galleryLabel}
        </label>
      </div>

      <p className="text-sm leading-6 text-on-surface-muted">{helperText}</p>
    </div>
  );
}
