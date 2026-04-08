"use client"
import { useState, useEffect } from "react"
import type { PlantRead } from "@/lib/types"

// Returns days since date, or null if no date
function daysSince(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const diff = Date.now() - new Date(dateStr).getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24))
}

function overdueThreshold(plant: PlantRead): number {
  // 7 days for Brachychiton, 3 days for all others
  return plant.species?.toLowerCase().includes("brachychiton") ? 7 : 3
}

export function OverdueAlert({ plants }: { plants: PlantRead[] }) {
  const [dismissed, setDismissed] = useState<Set<number>>(new Set())
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Restore dismissed set from sessionStorage
    try {
      const stored = sessionStorage.getItem("overdue-dismissed")
      if (stored) setDismissed(new Set(JSON.parse(stored)))
    } catch {}
  }, [])

  const overduePlants = plants.filter((p) => {
    if (dismissed.has(p.id)) return false
    const days = daysSince(p.last_checked_at)
    if (days === null) return false  // never checked = no alert
    return days >= overdueThreshold(p)
  })

  if (!mounted || overduePlants.length === 0) return null

  function dismiss(plantId: number) {
    setDismissed((prev) => {
      const next = new Set(prev)
      next.add(plantId)
      try { sessionStorage.setItem("overdue-dismissed", JSON.stringify([...next])) } catch {}
      return next
    })
  }

  return (
    <section className="space-y-2">
      {overduePlants.map((plant) => {
        const days = daysSince(plant.last_checked_at)!
        return (
          <div
            key={plant.id}
            className="flex items-center justify-between gap-3 rounded-[1rem] border border-caution/30 bg-caution/10 px-4 py-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-caution">
              <span>⚠</span>
              <span>
                <a href={`/plants/${plant.slug}`} className="underline underline-offset-2">{plant.name_he}</a>
                {" "}לא נבדק{" "}{days === 1 ? "יום" : `${days} ימים`}
              </span>
            </div>
            <button
              onClick={() => dismiss(plant.id)}
              className="shrink-0 text-xs text-on-surface-muted hover:text-on-surface"
              aria-label="סגור התראה"
            >
              ✕
            </button>
          </div>
        )
      })}
    </section>
  )
}
