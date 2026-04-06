"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { balconyMeta, userProfile } from "@/lib/mock-data";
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
  const now = formatMetricDateTime(new Date().toISOString());
  const [datePart = now, timePart = ""] = now.split(", ");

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
            <p className="text-metric text-xs text-on-surface-muted">{timePart}</p>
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

          <div className="space-y-4 p-6">
            <div className="paper-soft rounded-[1.6rem] p-4">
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
          <header className="sticky top-0 z-30 hidden bg-background md:block">
            <div className="px-6 py-4 lg:px-10">
              <div className="paper-soft grid items-end gap-5 rounded-[2rem] px-6 py-5 lg:grid-cols-[auto_1fr_auto]">
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.25em] text-on-surface-muted">
                    מצב עבודה
                  </p>
                  <p className="mt-2 font-headline text-2xl font-extrabold text-primary">
                    העלאה ובדיקה
                  </p>
                </div>

                <label className="flex items-center gap-3 text-sm text-on-surface-muted">
                  <Icon className="text-base" name="search" />
                  <div className="w-full">
                    <input
                      className="studio-field"
                      disabled
                      placeholder="חיפוש מקומי יתווסף בהמשך"
                      type="text"
                    />
                    <p className="mt-2 text-xs text-on-surface-muted">
                      חיפוש עדיין לא מחובר לנתונים חיים.
                    </p>
                  </div>
                </label>

                <div className="flex items-center gap-4">
                  <div className="text-left">
                    <p className="text-metric text-sm font-bold text-primary">{timePart}</p>
                    <p className="text-xs text-on-surface-muted">{datePart}</p>
                  </div>
                  <Button href="/logs/new">
                    <Icon name="upload" />
                    העלאה חדשה
                  </Button>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 pb-24 pt-5 md:px-6 md:pb-10 md:pt-6 lg:px-10">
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
