"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { balconyApi } from "@/lib/api";
import type { AIAnalysisRead } from "@/lib/types";

const POLL_MS = 5000;
const ACTIVE = new Set(["pending", "running"]);

function statusLabel(s: AIAnalysisRead["status"]) {
  if (s === "pending") return { text: "ממתין", className: "bg-outline-soft/50 text-on-surface-muted" };
  if (s === "running") return { text: "בבדיקה...", className: "bg-tertiary/15 text-caution" };
  if (s === "done")    return { text: "הושלם", className: "bg-secondary/15 text-secondary" };
  return { text: "נכשל", className: "bg-error/10 text-error" };
}

function dateLabel(analysis: AIAnalysisRead) {
  const raw = analysis.created_at;
  if (!raw) return "—";
  const d = new Date(raw);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

interface Props {
  plantSlug: string;
  initialAnalyses: AIAnalysisRead[];
}

export function AnalysisHistoryPanel({ plantSlug, initialAnalyses }: Props) {
  const [analyses, setAnalyses] = useState<AIAnalysisRead[]>(initialAnalyses);
  const [retrying, setRetrying] = useState<Record<number, boolean>>({});
  const router = useRouter();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const hasActive = analyses.some((a) => ACTIVE.has(a.status));

  const refresh = useCallback(async () => {
    try {
      const updated = await balconyApi.getPlantAnalyses(plantSlug);
      setAnalyses(updated);
      const anyActive = updated.some((a) => ACTIVE.has(a.status));
      if (!anyActive) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
        router.refresh();
      }
    } catch {
      // ignore transient errors
    }
  }, [plantSlug, router]);

  useEffect(() => {
    if (!hasActive) return;
    intervalRef.current = setInterval(() => { void refresh(); }, POLL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [hasActive, refresh]);

  async function handleRetry(analysisId: number) {
    setRetrying((prev) => ({ ...prev, [analysisId]: true }));
    try {
      const updated = await balconyApi.retryAnalysis(analysisId);
      setAnalyses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      void refresh();
    } catch {
      // leave error state, user can try again
    } finally {
      setRetrying((prev) => ({ ...prev, [analysisId]: false }));
    }
  }

  if (analyses.length === 0) return null;

  return (
    <div className="mt-4 space-y-2">
      <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">היסטוריית ניתוחים</p>
      <ul className="space-y-2">
        {analyses.map((analysis) => {
          const badge = statusLabel(analysis.status);
          return (
            <li
              key={analysis.id}
              className="flex items-center justify-between gap-3 rounded-[1rem] bg-surface-plain px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                  {badge.text}
                </span>
                <span className="text-sm text-on-surface-muted">{dateLabel(analysis)}</span>
                {analysis.ai_summary && (
                  <span className="hidden max-w-[200px] truncate text-sm sm:block">
                    {analysis.ai_summary}
                  </span>
                )}
              </div>
              {analysis.status === "error" && (
                <button
                  className="rounded-full bg-caution/15 px-3 py-1 text-xs font-semibold text-caution transition hover:bg-caution/25 disabled:opacity-50"
                  disabled={retrying[analysis.id]}
                  onClick={() => { void handleRetry(analysis.id); }}
                  type="button"
                >
                  {retrying[analysis.id] ? "שולח..." : "נסה שוב"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
