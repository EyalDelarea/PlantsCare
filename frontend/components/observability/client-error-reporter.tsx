"use client";

import { useEffect } from "react";

interface ClientErrorPayload {
  details?: string[];
  href: string;
  message: string;
  source: string;
  stack?: string;
  timestamp: string;
  userAgent: string;
}

const seenErrors = new Set<string>();
const MAX_REPORTED_ERRORS = 30;
const HYDRATION_PATTERNS = [
  "hydration",
  "text content does not match server-rendered html",
  "server-rendered html",
  "unhandled runtime error",
];

function stringifyConsoleArg(value: unknown) {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }

  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function shouldReportConsoleMessage(message: string) {
  const normalized = message.toLowerCase();
  return HYDRATION_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function sendClientError(payload: ClientErrorPayload) {
  const fingerprint = `${payload.source}:${payload.message}:${payload.href}`;
  if (seenErrors.has(fingerprint)) {
    return;
  }

  seenErrors.add(fingerprint);
  if (seenErrors.size > MAX_REPORTED_ERRORS) {
    const firstKey = seenErrors.values().next().value as string | undefined;
    if (firstKey) {
      seenErrors.delete(firstKey);
    }
  }

  const body = JSON.stringify(payload);

  if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
    const blob = new Blob([body], { type: "application/json" });
    navigator.sendBeacon("/api/client-errors", blob);
    return;
  }

  fetch("/api/client-errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

export function ClientErrorReporter() {
  useEffect(() => {
    const report = (payload: Omit<ClientErrorPayload, "href" | "timestamp" | "userAgent">) => {
      sendClientError({
        ...payload,
        href: window.location.href,
        timestamp: new Date().toISOString(),
        userAgent: window.navigator.userAgent,
      });
    };

    const handleError = (event: ErrorEvent) => {
      report({
        source: "window.error",
        message: event.message || "Uncaught window error",
        stack: event.error instanceof Error ? event.error.stack : undefined,
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      report({
        source: "window.unhandledrejection",
        message:
          reason instanceof Error ? reason.message : stringifyConsoleArg(reason) || "Unhandled rejection",
        stack: reason instanceof Error ? reason.stack : undefined,
      });
    };

    const originalConsoleError = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      const message = args.map(stringifyConsoleArg).join(" ");

      if (shouldReportConsoleMessage(message)) {
        report({
          source: "console.error",
          message,
          details: args.map(stringifyConsoleArg).slice(0, 5),
        });
      }

      originalConsoleError(...args);
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      console.error = originalConsoleError;
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  return null;
}
