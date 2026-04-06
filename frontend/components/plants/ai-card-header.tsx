"use client";

import { useCallback, useState } from "react";

import { AnalysisPoller } from "@/components/plants/analysis-poller";
import { balconyApi } from "@/lib/api";

interface AICardHeaderProps {
  analysisId: number | null;
  initialStatus: string | null;
}

export function AICardHeader({
  analysisId,
  initialStatus,
}: AICardHeaderProps) {
  const [status, setStatus] = useState(initialStatus ?? "done");
  const handleStatusChange = useCallback((nextStatus: string) => {
    setStatus(nextStatus);
  }, []);

  const isActive = status === "pending" || status === "running";
  const isError = status === "error";

  return (
    <>
      {analysisId && isActive ? (
        <AnalysisPoller
          analysisId={analysisId}
          onStatusChange={handleStatusChange}
        />
      ) : null}
      {isActive ? (
        <span className="animate-pulse rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          מנתח...
        </span>
      ) : null}
      {isError ? (
        <button
          className="text-xs font-semibold text-caution underline underline-offset-4"
          onClick={() => {
            if (!analysisId) {
              return;
            }

            void balconyApi.retryAnalysis(analysisId).then(() => {
              setStatus("pending");
            });
          }}
          type="button"
        >
          שגיאה - נסה שוב
        </button>
      ) : null}
    </>
  );
}
