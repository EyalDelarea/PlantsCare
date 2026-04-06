"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/icon";
import { balconyMeta } from "@/lib/mock-data";
import { cn, formatMetricDateTime, routeSection } from "@/lib/utils";

const navItems = [
  { key: "dashboard", href: "/dashboard", label: "סקירה", icon: "dashboard" },
  { key: "planters", href: "/planters", label: "אדניות", icon: "table_bar" },
  { key: "plants", href: "/plants", label: "צמחים", icon: "potted_plant" },
  { key: "logs", href: "/logs", label: "יומן", icon: "menu_book" },
  { key: "settings", href: "/settings", label: "הגדרות", icon: "settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activeSection = routeSection(pathname);
  const [timePart, setTimePart] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = formatMetricDateTime(new Date().toISOString());
      const [, nextTimePart = ""] = now.split(", ");
      setTimePart(nextTimePart);
    };

    updateTime();
    const intervalId = window.setInterval(updateTime, 60_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <div className="mx-auto flex min-h-screen max-w-[1680px] lg:flex-row-reverse">
        <aside className="hidden w-72 flex-col bg-surface-low lg:flex">
          <div className="space-y-3 p-8">
            <p className="font-headline text-2xl font-extrabold tracking-tight text-primary md:text-3xl">
              {balconyMeta.title}
            </p>
            <p className="text-sm leading-6 text-on-surface-muted">
              {balconyMeta.subtitle}
            </p>
            <p
              className="text-metric min-h-[1rem] text-xs text-on-surface-muted"
              suppressHydrationWarning
            >
              {timePart || "\u00a0"}
            </p>
          </div>

          <nav className="flex-1 space-y-2 px-4">
            {navItems.map((item) => {
              const active = activeSection === item.key;
              return (
                <Link
                  key={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-[1.35rem] px-4 py-3 text-sm font-semibold transition",
                    active
                      ? "paper-soft text-primary"
                      : "text-on-surface-muted hover:bg-surface",
                  )}
                  href={item.href}
                >
                  <Icon className={cn(active && "fill")} name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 px-4 pb-24 pt-5 md:px-6 md:pb-10 md:pt-5 lg:px-10">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
      </div>

      <nav className="safe-pb fixed bottom-0 left-0 right-0 z-50 px-2 pb-1 pt-2 lg:hidden">
        <div className="soft-dock mx-auto grid max-w-md grid-cols-5 gap-1 rounded-[1.45rem] border border-white/40 p-1.5">
          {navItems.map((item) => {
            const active = activeSection === item.key;
            return (
              <Link
                key={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-[1rem] px-1 py-2 text-[10px] font-medium transition",
                  active ? "bg-surface-plain text-primary shadow-paper" : "text-on-surface-muted",
                )}
                href={item.href}
              >
                <Icon className={cn("text-[1.2rem]", active && "fill")} name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
