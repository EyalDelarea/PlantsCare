"use client";

import { useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import type { ImportPhotoState, PlantRead } from "@/lib/types";

interface PhotoCardProps {
  photo: ImportPhotoState;
  plants: PlantRead[];
  activePlantId: number | null;
  onPaintStart: () => void;
  onPaintPhoto: (photoId: string) => void;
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

export function PhotoCard({
  photo,
  plants,
  activePlantId,
  onPaintStart,
  onPaintPhoto,
  onPlantChange,
}: PhotoCardProps) {
  const suppressClickRef = useRef(false);
  const icon = statusIcon[photo.status];
  const assignedPlant = plants.find((p) => p.id === photo.plantId) ?? null;
  const isInteractive = photo.status !== "uploading" && photo.status !== "done";

  function assignActivePlant() {
    if (!isInteractive) return;
    if (activePlantId !== null && photo.plantId !== activePlantId) {
      onPlantChange(photo.id, activePlantId);
    }
  }

  function handleClick() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }

    assignActivePlant();
  }

  function handlePointerDown(e: React.PointerEvent) {
    if (!isInteractive || activePlantId === null) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    suppressClickRef.current = true;
    onPaintStart();
    assignActivePlant();
  }

  function handlePointerEnter() {
    if (!isInteractive || activePlantId === null) return;
    onPaintPhoto(photo.id);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    if (!isInteractive) return;
    const raw = e.dataTransfer.getData("plantId");
    const plantId = raw ? Number(raw) : null;
    if (plantId !== null && !isNaN(plantId)) {
      onPlantChange(photo.id, plantId);
    }
  }

  const hasActivePlant = activePlantId !== null && isInteractive;

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-[10px] border bg-white shadow-paper transition-all",
        hasActivePlant
          ? "cursor-pointer touch-none border-primary/60 ring-2 ring-primary/30 hover:ring-primary/60"
          : assignedPlant
            ? "border-secondary/40"
            : "border-outline-soft/30",
      )}
      role={hasActivePlant ? "button" : undefined}
      tabIndex={hasActivePlant ? 0 : undefined}
      onPointerDown={handlePointerDown}
      onPointerEnter={handlePointerEnter}
      onDragOver={(e) => { if (isInteractive) e.preventDefault(); }}
      onDrop={handleDrop}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          assignActivePlant();
        }
      }}
    >
      {/* Thumbnail */}
      <div className="relative aspect-square overflow-hidden rounded-t-[10px] bg-surface-low">
        <img
          alt={photo.file.name}
          className="h-full w-full object-cover"
          draggable={false}
          src={photo.previewUrl}
        />
        {/* Status overlay */}
        {icon && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <Icon className={cn("text-2xl text-white", statusColor[photo.status])} name={icon} />
          </div>
        )}
        {/* Drop hint overlay */}
        {hasActivePlant && !assignedPlant && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-t-[10px] bg-primary/10">
            <Icon className="text-xl text-primary" name="add_circle" />
          </div>
        )}
      </div>

      {/* Plant chip or placeholder */}
      <div className="p-1.5">
        {assignedPlant ? (
          <div className="flex items-center justify-between gap-1">
            <span className="min-w-0 truncate text-[10px] font-semibold text-primary">
              {assignedPlant.name_he}
            </span>
            {isInteractive && (
              <button
                className="shrink-0 text-on-surface-muted hover:text-error"
                type="button"
                aria-label="הסר שיוך"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); onPlantChange(photo.id, null); }}
              >
                <Icon className="text-xs" name="close" />
              </button>
            )}
          </div>
        ) : (
          <p className="text-center text-[10px] text-on-surface-muted/60">
            {hasActivePlant ? "לחץ או גרור לשיוך" : "גרור צמח"}
          </p>
        )}
      </div>

      {/* Error message */}
      {photo.status === "error" && photo.errorMessage && (
        <p className="px-1.5 pb-1.5 text-[10px] leading-4 text-error">{photo.errorMessage}</p>
      )}
    </div>
  );
}
