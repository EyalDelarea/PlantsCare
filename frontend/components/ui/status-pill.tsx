import { cn } from "@/lib/utils";
import type { HealthStatus } from "@/lib/types";

const styles: Record<HealthStatus, string> = {
  "ללא נתונים": "text-on-surface-muted",
  חיוני: "text-secondary",
  מעקב: "text-caution",
  צמא: "text-error",
  "עומס חום": "text-error",
  דישון: "text-primary",
  "לא ודאי": "text-on-surface-muted",
};

const dots: Record<HealthStatus, string> = {
  "ללא נתונים": "bg-outline",
  חיוני: "bg-secondary",
  מעקב: "bg-caution",
  צמא: "bg-error",
  "עומס חום": "bg-error",
  דישון: "bg-primary",
  "לא ודאי": "bg-outline",
};

interface StatusPillProps {
  status: HealthStatus;
  className?: string;
}

export function StatusPill({ status, className }: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm font-semibold",
        styles[status],
        className,
      )}
    >
      <span className={cn("h-2.5 w-2.5 rounded-full", dots[status])} />
      {status}
    </span>
  );
}
