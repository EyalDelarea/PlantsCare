"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { balconyApi } from "@/lib/api";
import type { AIAnalysisRead } from "@/lib/types";

interface AnalysisPollerProps {
  analysisId: number;
  onUpdate: (analysis: AIAnalysisRead) => void;
  refreshOnDone?: boolean;
}

const POLL_INTERVAL_MS = 5000;
const ACTIVE_STATUSES = new Set(["pending", "running"]);

export function AnalysisPoller({
  analysisId,
  onUpdate,
  refreshOnDone = true,
}: AnalysisPollerProps) {
  const router = useRouter();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    function stop() {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    async function poll() {
      try {
        const analysis = await balconyApi.getAnalysis(analysisId);
        onUpdate(analysis);

        if (analysis.status === "done") {
          stop();
          if (refreshOnDone) {
            router.refresh();
          }
          return;
        }

        if (!ACTIVE_STATUSES.has(analysis.status)) {
          stop();
        }
      } catch {
        // Ignore transient network errors and try again on the next interval.
      }
    }

    intervalRef.current = setInterval(poll, POLL_INTERVAL_MS);
    void poll();

    return stop;
  }, [analysisId, onUpdate, refreshOnDone, router]);

  return null;
}
