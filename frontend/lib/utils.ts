export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function formatHebrewDate(input: string) {
  return new Intl.DateTimeFormat("he-IL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(input));
}

export function formatHebrewDay(input: string) {
  return new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(new Date(input));
}

export function formatMetricDateTime(input: string) {
  return new Intl.DateTimeFormat("he-IL", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(input));
}

export function formatPhotoDateLabel(photo: {
  capture_date?: string | null;
  uploaded_at?: string | null;
}) {
  const value = photo.capture_date ?? photo.uploaded_at;
  return value ? formatHebrewDate(value) : "ללא תאריך";
}

export function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function relativeDays(input: string) {
  const then = new Date(input).getTime();
  const delta = Date.now() - then;
  const days = Math.max(1, Math.round(delta / 86_400_000));

  if (days === 1) return "לפני יום";
  if (days === 2) return "לפני יומיים";
  return `לפני ${days} ימים`;
}

export function routeSection(pathname: string) {
  if (pathname.startsWith("/planters")) return "planters";
  if (pathname.startsWith("/plants")) return "plants";
  if (pathname.startsWith("/logs")) return "logs";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/compare")) return "compare";
  if (pathname.startsWith("/import")) return "import";
  return "dashboard";
}
