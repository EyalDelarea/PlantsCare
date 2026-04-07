"use client";

import { useCallback, useState } from "react";

import { AnalysisPoller } from "@/components/plants/analysis-poller";
import { balconyApi } from "@/lib/api";

interface AICardHeaderProps {
  analysisId: number | null;
  initialStatus: string | null;
}

function AIReviewBadge() {
  return (
    <span
      aria-live="polite"
      className="ai-review-badge"
      role="status"
    >
      <span className="ai-review-badge__plant" aria-hidden="true">
        <svg className="ai-review-badge__sprout" viewBox="0 0 48 48">
          <path
            className="ai-review-badge__pot"
            d="M13 28h22l-2.8 10H15.8L13 28Z"
          />
          <path
            className="ai-review-badge__soil"
            d="M17 28c1.8-1.2 4.2-1.8 7-1.8s5.2.6 7 1.8"
          />
          <path
            className="ai-review-badge__stem"
            d="M24 28V15.5"
          />
          <path
            className="ai-review-badge__leaf ai-review-badge__leaf--left"
            d="M23.7 18.8C18.5 18.8 15.1 15.6 14.2 10c4.9.2 8.4 2 9.5 8.8Z"
          />
          <path
            className="ai-review-badge__leaf ai-review-badge__leaf--right"
            d="M24.3 17.1c4.9 0 8.1-2.6 9.5-7.1-4.7 0-8.1 1.7-9.5 7.1Z"
          />
          <circle className="ai-review-badge__spark ai-review-badge__spark--1" cx="34" cy="12" r="1.7" />
          <circle className="ai-review-badge__spark ai-review-badge__spark--2" cx="12.5" cy="16.5" r="1.2" />
        </svg>
      </span>

      <span className="flex items-center gap-1.5">
        <span className="text-xs font-semibold tracking-[0.02em]">בבדיקה</span>
        <span className="ai-review-badge__dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </span>
    </span>
  );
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
      {isActive ? <AIReviewBadge /> : null}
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
