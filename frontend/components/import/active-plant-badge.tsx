"use client";

import { Icon } from "@/components/ui/icon";

interface ActivePlantBadgeProps {
  plantName: string;
  onDismiss: () => void;
}

export function ActivePlantBadge({ plantName, onDismiss }: ActivePlantBadgeProps) {
  return (
    <div className="fixed left-4 z-[60] flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-outline-soft/30 bg-white/95 px-3 py-2 shadow-paper backdrop-blur [bottom:calc(8.75rem+env(safe-area-inset-bottom))] lg:bottom-6">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="text-base" name="local_florist" />
        </span>
        <p className="min-w-0 truncate text-sm font-semibold text-on-surface">
          משייך כעת: {plantName}
        </p>
      </div>
      <button
        aria-label="בטל שיוך פעיל"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-on-surface-muted transition hover:bg-surface-low hover:text-on-surface"
        type="button"
        onClick={onDismiss}
      >
        <Icon className="text-base" name="close" />
      </button>
    </div>
  );
}
