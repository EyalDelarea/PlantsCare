"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface InlineFollowupQuestionPanelProps {
  answer: string;
  error: string | null;
  isRefreshing: boolean;
  isSubmitting: boolean;
  onAnswerChange: (value: string) => void;
  onSubmit: () => void;
  options: string[];
  question: string;
}

export function InlineFollowupQuestionPanel({
  answer,
  error,
  isRefreshing,
  isSubmitting,
  onAnswerChange,
  onSubmit,
  options,
  question,
}: InlineFollowupQuestionPanelProps) {
  const trimmedAnswer = answer.trim();

  return (
    <div className="rounded-[1.35rem] bg-surface-plain p-4">
      <p className="font-semibold">שאלה קצרה אחת לפני שליחה</p>
      <p className="mt-3 text-sm leading-6 text-on-surface">{question}</p>

      {options.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {options.map((option) => {
            const active = option === answer;
            return (
              <button
                key={option}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-semibold transition",
                  active
                    ? "bg-terracotta text-white shadow-paper"
                    : "bg-white/90 text-on-surface shadow-[inset_0_0_0_1px_rgba(225,191,180,0.5)]",
                )}
                disabled={isSubmitting}
                onClick={() => onAnswerChange(option)}
                type="button"
              >
                {option}
              </button>
            );
          })}
        </div>
      ) : null}

      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!trimmedAnswer || isSubmitting) {
            return;
          }
          onSubmit();
        }}
      >
        <textarea
          className="studio-field studio-textarea min-h-[112px]"
          disabled={isSubmitting}
          enterKeyHint="send"
          onChange={(event) => onAnswerChange(event.target.value)}
          onFocus={(event) => event.target.scrollIntoView({ behavior: "smooth", block: "center" })}
          placeholder="כתוב תשובה קצרה לפי מה שאתה רואה עכשיו."
          value={answer}
        />

        {error ? (
          <p className="text-sm font-semibold text-caution">{error}</p>
        ) : null}

        {isRefreshing ? (
          <p className="text-sm text-on-surface-muted">
            <Icon className="ml-1 inline animate-spin text-base" name="sync" />
            בודקים מחדש לפי התשובה שנשלחה...
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="w-full sm:w-auto" disabled={isSubmitting || !trimmedAnswer} type="submit">
            <Icon name="send" />
            {isSubmitting ? "שולח..." : "שלח תשובה"}
          </Button>
        </div>
      </form>
    </div>
  );
}
