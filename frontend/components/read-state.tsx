import type { ReactNode } from "react";

interface ReadStateProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

export function ReadState({ title, description, actions }: ReadStateProps) {
  return (
    <section className="rounded-[2rem] bg-surface-low p-6 shadow-paper md:p-8">
      <div className="max-w-2xl space-y-4">
        <p className="text-metric text-xs font-semibold uppercase tracking-[0.24em] text-primary">
          מצב תצוגה
        </p>
        <h1 className="font-headline text-3xl font-extrabold tracking-tight md:text-5xl">
          {title}
        </h1>
        <p className="max-w-2xl text-base leading-7 text-on-surface-muted md:text-lg">
          {description}
        </p>
      </div>

      {actions ? <div className="mt-6 flex flex-wrap gap-3">{actions}</div> : null}
    </section>
  );
}
