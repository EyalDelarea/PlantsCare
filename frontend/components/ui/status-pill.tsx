import { cn } from "@/lib/utils";
import { healthStatusColor } from "@/lib/utils";

interface StatusPillProps {
  status: string | null | undefined;
  className?: string;
}

export function StatusPill({ status, className }: StatusPillProps) {
  if (!status) return null;

  const { text, dot } = healthStatusColor(status);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm font-semibold",
        text,
        className,
      )}
    >
      <span className={cn("h-2.5 w-2.5 rounded-full", dot)} />
      {status}
    </span>
  );
}
