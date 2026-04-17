"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { balconyApi } from "@/lib/api";
import { Icon } from "@/components/ui/icon";

export function AnalyseButton({ plantSlug }: { plantSlug: string }) {
  const [loading, setLoading] = useState(false);
  const [queued, setQueued] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleClick() {
    setLoading(true);
    setError(null);
    try {
      const results = await balconyApi.analyseAllPhotos(plantSlug);
      setQueued(results.length);
      router.refresh();
    } catch {
      setError("לא הצלחנו לתור את הניתוח. נסה שוב.");
    } finally {
      setLoading(false);
    }
  }

  if (queued !== null) {
    return (
      <span className="text-xs font-semibold text-secondary">
        {queued === 1 ? "ניתוח אחד בתור" : `${queued} ניתוחים בתור`} ✓
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="flex items-center gap-1.5 rounded-full bg-tertiary/15 px-3 py-1.5 text-xs font-semibold text-caution transition hover:bg-tertiary/25 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={loading}
        onClick={() => { void handleClick(); }}
        type="button"
      >
        <Icon className="text-sm" name="auto_awesome" />
        {loading ? "שולח לתור..." : "הפעל ניתוח AI"}
      </button>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}
