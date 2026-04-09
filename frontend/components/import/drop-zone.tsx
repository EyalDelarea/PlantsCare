"use client";

import { useRef, useState } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export function DropZone({ onFiles, disabled }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(fileList: FileList | null) {
    if (!fileList) return;
    const accepted = Array.from(fileList).filter((f) =>
      ["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"].includes(
        f.type.toLowerCase(),
      ),
    );
    if (accepted.length > 0) onFiles(accepted);
  }

  return (
    <div
      aria-label="גרור תמונות לכאן"
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[16px] border-2 border-dashed px-8 py-12 transition",
        dragging
          ? "border-primary bg-primary/5"
          : "border-outline-soft/50 bg-surface-low hover:border-primary/50 hover:bg-surface-plain",
        disabled && "pointer-events-none opacity-50",
      )}
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onDragLeave={() => setDragging(false)}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
    >
      <Icon
        className={cn(
          "text-4xl transition",
          dragging ? "text-primary" : "text-on-surface-muted",
        )}
        name="cloud_upload"
      />
      <div className="text-center">
        <p className="text-sm font-semibold text-on-surface">
          גרור תמונות לכאן או לחץ לבחירה
        </p>
        <p className="mt-1 text-xs text-on-surface-muted">JPG · PNG · HEIC · WEBP</p>
      </div>
      <input
        ref={inputRef}
        accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
        className="sr-only"
        multiple
        type="file"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}
