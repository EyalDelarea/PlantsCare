"use client"
import { useState } from "react"
import type { PlantGalleryEntryRead } from "@/lib/types"
import { formatPhotoDateLabel } from "@/lib/utils"

export function PhotoTimeline({ photos, plantName }: { photos: PlantGalleryEntryRead[]; plantName: string }) {
  const [open, setOpen] = useState<PlantGalleryEntryRead | null>(null)

  return (
    <>
      <div className="no-scrollbar mt-5 flex gap-4 overflow-x-auto pb-1">
        {photos.map((photo, index) => (
          <button
            key={`${photo.id}-${index}`}
            className="min-w-[148px] overflow-hidden rounded-[1.4rem] bg-surface-plain text-left transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => setOpen(photo)}
            type="button"
          >
            <img
              alt={`${plantName} ${index + 1}`}
              className="aspect-square w-[148px] object-cover"
              loading="lazy"
              src={photo.thumbnail_url ?? photo.image_url}
            />
            <div className="p-3">
              <p className="text-sm font-semibold">{formatPhotoDateLabel(photo)}</p>
            </div>
          </button>
        ))}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setOpen(null)}
        >
          <div className="relative max-h-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <img
              alt={plantName}
              className="max-h-[80vh] max-w-full rounded-[1rem] object-contain shadow-xl"
              src={open.image_url}
            />
            <div className="mt-3 text-center text-sm text-white/80">{formatPhotoDateLabel(open)}</div>
            <button
              className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/40"
              onClick={() => setOpen(null)}
              type="button"
              aria-label="סגור"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  )
}
