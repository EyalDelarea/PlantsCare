"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/contexts/auth-context";

export default function LoginPage() {
  const { login, user, isLoading } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/dashboard");
    }
  }, [isLoading, user, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(username, password);
      router.replace("/dashboard");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "שגיאה בלתי צפויה. נסה שוב.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isLoading && user) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="font-headline text-3xl font-extrabold tracking-tight text-primary">
            גינת המרפסת
          </h1>
          <p className="mt-2 text-sm text-on-surface-muted">
            התחבר כדי לנהל את הגינה שלך
          </p>
        </div>

        <form className="white-card space-y-4 rounded-[14px] p-6 shadow-paper" onSubmit={handleSubmit}>
          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
              שם משתמש
            </span>
            <input
              autoComplete="username"
              className="w-full border-b-2 border-outline-soft bg-transparent px-0 py-3 outline-none transition focus:border-primary"
              disabled={isSubmitting}
              required
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.25em] text-on-surface-muted">
              סיסמה
            </span>
            <input
              autoComplete="current-password"
              className="w-full border-b-2 border-outline-soft bg-transparent px-0 py-3 outline-none transition focus:border-primary"
              disabled={isSubmitting}
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error && (
            <p className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">
              {error}
            </p>
          )}

          <button
            className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "מתחבר…" : "התחבר"}
          </button>
        </form>
      </div>
    </div>
  );
}
