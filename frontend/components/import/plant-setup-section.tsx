"use client";

import { useState } from "react";

import { Icon } from "@/components/ui/icon";
import { balconyApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { PlantRead } from "@/lib/types";

interface PlantSetupSectionProps {
  plants: PlantRead[];
}

export function PlantSetupSection({ plants }: PlantSetupSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [plantedAt, setPlantedAt] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      plants.map((p) => [p.id, p.planted_at?.slice(0, 10) ?? ""]),
    ),
  );
  const [saving, setSaving] = useState<Record<number, boolean>>({});

  async function handleDateChange(plantId: number, slug: string, date: string) {
    setPlantedAt((prev) => ({ ...prev, [plantId]: date }));
    setSaving((prev) => ({ ...prev, [plantId]: true }));
    try {
      await balconyApi.updatePlant(slug, { planted_at: date || null });
    } finally {
      setSaving((prev) => ({ ...prev, [plantId]: false }));
    }
  }

  const allSet = plants.every((p) => plantedAt[p.id]);

  return (
    <section className="white-card rounded-[14px] p-4 shadow-paper md:p-5">
      <button
        className="flex w-full items-center justify-between gap-3 text-right"
        type="button"
        onClick={() => setCollapsed((v) => !v)}
      >
        <div>
          <h2 className="font-headline text-lg font-extrabold">הגדרת מועד שתילה</h2>
          {allSet && collapsed && (
            <p className="mt-0.5 text-xs text-secondary">✓ הגדרת מועד שתילה הושלמה</p>
          )}
        </div>
        <Icon
          className={cn("text-on-surface-muted transition", collapsed ? "rotate-180" : "")}
          name="expand_less"
        />
      </button>

      {!collapsed && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {plants.map((plant) => (
            <div
              key={plant.id}
              className="flex items-center justify-between gap-3 rounded-[8px] bg-surface-low px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{plant.name_he}</p>
                <p className="text-xs text-on-surface-muted">{plant.planter_name}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <input
                  className="rounded-[6px] border border-outline-soft/40 bg-white px-2 py-1 text-xs"
                  type="date"
                  value={plantedAt[plant.id] ?? ""}
                  onChange={(e) =>
                    handleDateChange(plant.id, plant.slug, e.target.value)
                  }
                />
                {saving[plant.id] && (
                  <Icon className="animate-spin text-sm text-on-surface-muted" name="progress_activity" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
