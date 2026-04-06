"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyMeta, userProfile } from "@/lib/mock-data";
import { cn, formatMetricDateTime, routeSection } from "@/lib/utils";

const navItems = [
  { key: "dashboard", href: "/dashboard", label: "סקירה", icon: "dashboard" },
  { key: "planters", href: "/planters", label: "מיכלים", icon: "table_bar" },
  { key: "plants", href: "/plants", label: "צמחים", icon: "potted_plant" },
  { key: "logs", href: "/logs", label: "יומן", icon: "menu_book" },
  { key: "settings", href: "/settings", label: "הגדרות", icon: "settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activeSection = routeSection(pathname);
  const now = formatMetricDateTime(new Date().toISOString());

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <div className="mx-auto flex min-h-screen max-w-[1680px] lg:flex-row-reverse">
        <aside className="hidden w-72 flex-col border-l border-outline-soft/50 bg-surface-low lg:flex">
          <div className="p-8">
            <p className="font-headline text-2xl font-extrabold tracking-tight text-primary">
              {balconyMeta.title}
            </p>
            <p className="mt-1 text-sm text-on-surface-muted">
              סטודיו לגינון ים תיכוני
            </p>
          </div>

          <nav className="flex-1 space-y-2 px-4">
            {navItems.map((item) => {
              const active = activeSection === item.key;
              return (
                <Link
                  key={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition",
                    active
                      ? "bg-surface-plain text-primary shadow-paper"
                      : "text-on-surface-muted hover:bg-surface-high",
                  )}
                  href={item.href}
                >
                  <Icon className={cn(active && "fill")} name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="space-y-4 border-t border-outline-soft/40 p-6">
            <div className="rounded-2xl bg-surface-plain p-4 shadow-paper">
              <p className="text-sm font-bold">{userProfile.name}</p>
              <p className="mt-1 text-xs text-on-surface-muted">{userProfile.role}</p>
            </div>
            <Button className="w-full" href="/logs/new">
              <Icon name="upload" />
              העלה תמונה
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="sticky top-0 z-40 bg-error px-4 py-2 text-center text-xs font-bold text-white md:px-6">
            אזהרת רעילות: חרצית עלולה להיות מסוכנת לכלבים
          </div>

          <header className="sticky top-8 z-30 hidden border-b border-outline-soft/30 bg-background/90 backdrop-blur md:block">
            <div className="flex items-center justify-between gap-6 px-6 py-4 lg:px-10">
              <div className="flex items-center gap-4">
                <button className="rounded-full p-2 transition hover:bg-surface-low" type="button">
                  <Icon name="notifications" />
                </button>
                <button className="rounded-full p-2 transition hover:bg-surface-low" type="button">
                  <Icon name="account_circle" />
                </button>
              </div>

              <div className="mx-auto hidden max-w-md flex-1 lg:block">
                <label className="flex items-center gap-3 rounded-full bg-surface-low px-4 py-3 text-sm text-on-surface-muted">
                  <Icon className="text-base" name="search" />
                  <input
                    className="w-full bg-transparent outline-none placeholder:text-on-surface-muted"
                    placeholder="חפש צמחים, יומנים או תובנות"
                    type="text"
                  />
                </label>
              </div>

              <div className="text-left">
                <p className="text-sm font-bold text-primary text-metric">{now.split(", ")[1]}</p>
                <p className="text-xs text-on-surface-muted">{now.split(", ")[0]}</p>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 pb-28 pt-6 md:px-6 md:pb-10 lg:px-10">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
      </div>

      <nav className="safe-pb fixed bottom-0 left-0 right-0 z-50 border-t border-outline-soft/40 bg-background/92 px-2 pt-2 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const active = activeSection === item.key;
            return (
              <Link
                key={item.href}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-[11px] font-medium transition",
                  active ? "text-primary" : "text-on-surface-muted",
                )}
                href={item.href}
              >
                <Icon className={cn("text-[1.35rem]", active && "fill")} name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
