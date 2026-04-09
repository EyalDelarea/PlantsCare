"use client";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import type { ImportPhotoState, PlantRead } from "@/lib/types";

interface PhotoCardProps {
  photo: ImportPhotoState;
  plants: PlantRead[];
  onPlantChange: (photoId: string, plantId: number | null) => void;
}

const statusIcon: Record<ImportPhotoState["status"], string> = {
  idle: "",
  uploading: "progress_activity",
  done: "check_circle",
  error: "error",
};

const statusColor: Record<ImportPhotoState["status"], string> = {
  idle: "",
  uploading: "text-on-surface-muted animate-spin",
  done: "text-secondary",
  error: "text-error",
};

export function PhotoCard({ photo, plants, onPlantChange }: PhotoCardProps) {
  const icon = statusIcon[photo.status];

  return (
    <div className="relative flex flex-col gap-2 rounded-[10px] border border-outline-soft/30 bg-white p-2 shadow-paper">
      {/* Thumbnail */}
      <div className="relative aspect-square overflow-hidden rounded-[8px] bg-surface-low">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={photo.file.name}
          className="h-full w-full object-cover"
          src={photo.previewUrl}
        />
        {/* Status overlay */}
        {icon && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <Icon className={cn("text-2xl text-white", statusColor[photo.status])} name={icon} />
          </div>
        )}
      </div>

      {/* Plant picker */}
      <select
        className="w-full rounded-[6px] border border-outline-soft/40 bg-white px-2 py-1.5 text-xs font-medium text-on-surface disabled:opacity-50"
        disabled={photo.status === "uploading" || photo.status === "done"}
        value={photo.plantId ?? ""}
        onChange={(e) =>
          onPlantChange(photo.id, e.target.value ? Number(e.target.value) : null)
        }
      >
        <option value="">בחר צמח...</option>
        {plants.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name_he} · {p.planter_name}
          </option>
        ))}
      </select>

      {/* Error message */}
      {photo.status === "error" && photo.errorMessage && (
        <p className="text-[10px] leading-4 text-error">{photo.errorMessage}</p>
      )}
    </div>
  );
}
