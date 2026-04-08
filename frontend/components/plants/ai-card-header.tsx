"use client";

import { useCallback, useEffect, useState } from "react";

import { AnalysisPoller } from "@/components/plants/analysis-poller";
import { balconyApi } from "@/lib/api";
import type { AIAnalysisRead } from "@/lib/types";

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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const handleUpdate = useCallback((analysis: AIAnalysisRead) => {
    setStatus(analysis.status);
    setErrorMessage(analysis.error_message);
    if (analysis.status !== "error") {
      setRetryError(null);
    }
  }, []);

  const isActive = status === "pending" || status === "running";
  const isError = status === "error";

  useEffect(() => {
    if (!analysisId || !isError) {
      return;
    }

    let cancelled = false;
    void balconyApi.getAnalysis(analysisId).then((analysis) => {
      if (!cancelled) {
        handleUpdate(analysis);
      }
    }).catch(() => {
      if (!cancelled) {
        setErrorMessage("בדיקת ה-AI נכשלה. אפשר לנסות שוב בעוד רגע.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [analysisId, handleUpdate, isError]);

  async function handleRetry() {
    if (!analysisId || isRetrying) {
      return;
    }

    setIsRetrying(true);
    setRetryError(null);

    try {
      const analysis = await balconyApi.retryAnalysis(analysisId);
      handleUpdate(analysis);
      setErrorMessage(null);
    } catch {
      setRetryError("לא הצלחנו לשלוח בקשת ניסיון נוסף. נסה שוב בעוד רגע.");
    } finally {
      setIsRetrying(false);
    }
  }

  return (
    <>
      {analysisId && isActive ? (
        <AnalysisPoller
          analysisId={analysisId}
          onUpdate={handleUpdate}
        />
      ) : null}
      {isActive ? <AIReviewBadge /> : null}
      {isError ? (
        <div className="basis-full rounded-[1.2rem] border border-caution/25 bg-white/70 p-4 shadow-[inset_0_0_0_1px_rgba(196,81,14,0.16)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-caution">בדיקת ה-AI נכשלה</p>
              <p className="mt-1 text-sm leading-6 text-on-surface-muted">
                {errorMessage ?? "בדיקת ה-AI נכשלה. אפשר לנסות שוב בעוד רגע."}
              </p>
              {retryError ? (
                <p className="mt-2 text-sm font-semibold text-caution">{retryError}</p>
              ) : null}
            </div>
            <button
              className="rounded-full bg-caution px-4 py-2 text-sm font-semibold text-white transition hover:bg-[color:rgba(196,81,14,0.92)] disabled:cursor-not-allowed disabled:opacity-70"
              disabled={isRetrying}
              onClick={() => {
                void handleRetry();
              }}
              type="button"
            >
              {isRetrying ? "שולח שוב..." : "נסה שוב"}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
