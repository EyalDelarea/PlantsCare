"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import type { PlantGalleryEntryRead } from "@/lib/types"
import { formatPhotoDateLabel } from "@/lib/utils"
import { balconyApi } from "@/lib/api"
import { Icon } from "@/components/ui/icon"

export function PhotoTimeline({ photos, plantName, plantSlug }: { photos: PlantGalleryEntryRead[]; plantName: string; plantSlug: string }) {
  const [photoList, setPhotoList] = useState(photos)
  const [open, setOpen] = useState<PlantGalleryEntryRead | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(photos.length === 20)
  const router = useRouter()

  async function loadMore() {
    setLoadingMore(true)
    try {
      const next = await balconyApi.getPlantGallery(plantSlug, photoList.length, 20)
      setPhotoList((prev) => [...prev, ...next])
      if (next.length < 20) setHasMore(false)
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <>
      <div className="no-scrollbar mt-5 flex gap-4 overflow-x-auto pb-1">
        {photoList.map((photo, index) => (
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

      {hasMore && (
        <div className="mt-3 flex justify-center">
          <button
            className="text-sm font-semibold text-primary disabled:opacity-50"
            disabled={loadingMore}
            onClick={loadMore}
            type="button"
          >
            {loadingMore ? "טוען..." : "טען עוד"}
          </button>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => { setOpen(null); setConfirmDeleteId(null); }}
        >
          <div className="relative max-h-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <img
              alt={plantName}
              className="max-h-[80vh] max-w-full rounded-[1rem] object-contain shadow-xl"
              src={open.image_url}
            />
            <div className="mt-3 text-center text-sm text-white/80">{formatPhotoDateLabel(open)}</div>
            {/* Delete button — two-tap confirm */}
            <button
              className={`absolute -left-3 -top-3 flex h-8 w-8 items-center justify-center rounded-full text-white transition ${
                confirmDeleteId === open.id
                  ? "bg-error hover:bg-error"
                  : "bg-white/20 hover:bg-white/40"
              }`}
              type="button"
              aria-label="מחק תמונה"
              onClick={async () => {
                if (confirmDeleteId !== open.id) {
                  setConfirmDeleteId(open.id);
                  return;
                }
                try {
                  await balconyApi.deletePhoto(open.id);
                  setPhotoList((prev) => prev.filter((p) => p.id !== open.id));
                  setOpen(null);
                  setConfirmDeleteId(null);
                  router.refresh();
                } catch {
                  setConfirmDeleteId(null);
                }
              }}
            >
              {confirmDeleteId === open.id ? (
                <span className="text-[10px] font-bold">מחק?</span>
              ) : (
                <Icon className="text-sm" name="delete" />
              )}
            </button>
            <button
              className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/40"
              onClick={() => { setOpen(null); setConfirmDeleteId(null); }}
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
