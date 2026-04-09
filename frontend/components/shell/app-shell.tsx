"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn, routeSection } from "@/lib/utils";

const navItems = [
  { key: "dashboard", href: "/dashboard", label: "סקירה", icon: "dashboard" },
  { key: "planters", href: "/planters", label: "אדניות", icon: "table_bar" },
  { key: "plants", href: "/plants", label: "צמחים", icon: "potted_plant" },
  { key: "logs", href: "/logs", label: "יומן", icon: "menu_book" },
  { key: "settings", href: "/settings", label: "הגדרות", icon: "settings" },
];

const desktopOnlyNavItems = [
  { key: "import", href: "/import", label: "ייבוא נתונים", icon: "cloud_upload" },
];

const sectionTitles: Record<string, string> = {
  dashboard: "סקירה",
  planters: "אדניות",
  plants: "צמחים",
  logs: "יומן",
  settings: "הגדרות",
  compare: "השוואה",
  import: "ייבוא נתונים",
};

export function AppShell({
  children,
  balconyNameSlot,
}: {
  children: React.ReactNode;
  balconyNameSlot: React.ReactNode;
}) {
  const pathname = usePathname();
  const activeSection = routeSection(pathname);
  const mobileTitle = sectionTitles[activeSection];

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <div className="mx-auto flex min-h-screen max-w-[1680px] flex-col">
        <header className="hidden border-b border-surface-low bg-white lg:block">
          <div className="relative flex h-[52px] items-center justify-between gap-6 px-10">
            <Link
              className="relative z-10 min-w-0 font-headline text-xl font-extrabold tracking-tight text-primary"
              href="/dashboard"
            >
              {balconyNameSlot}
            </Link>

            <nav className="pointer-events-none absolute inset-x-0 flex justify-center px-48">
              <div className="pointer-events-auto flex items-center gap-1">
                {navItems.map((item) => {
                  const active = activeSection === item.key;
                  return (
                    <Link
                      key={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                        active
                          ? "bg-background text-primary"
                          : "text-on-surface-muted hover:bg-background hover:text-on-surface",
                      )}
                      href={item.href}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                {desktopOnlyNavItems.map((item) => {
                  const active = activeSection === item.key;
                  return (
                    <Link
                      key={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                        active
                          ? "bg-background text-primary"
                          : "text-on-surface-muted hover:bg-background hover:text-on-surface",
                      )}
                      href={item.href}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </nav>

            <div className="relative z-10">
              <Button className="h-9 rounded-lg px-4 py-0 text-sm" href="/logs/new">
                <Icon name="photo_camera" />
                צילום חדש
              </Button>
            </div>
          </div>
        </header>

        <header className="sticky top-0 z-40 border-b border-surface-low bg-white lg:hidden">
          <div className="flex h-11 items-center justify-between px-4">
            <Link
              aria-label="צילום חדש"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-terracotta text-white shadow-[0_8px_18px_rgba(151,49,0,0.18)]"
              href="/logs/new"
            >
              <Icon className="text-[1rem]" filled name="add" />
            </Link>
            <p className="truncate text-sm font-semibold text-on-surface">
              {mobileTitle ?? balconyNameSlot}
            </p>
          </div>
        </header>

        <main className="flex-1 px-4 pb-28 pt-4 md:px-6 md:pt-5 lg:px-10 lg:pb-10 lg:pt-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      <nav className="safe-pb fixed bottom-0 left-0 right-0 z-50 px-2 pb-1 pt-2 lg:hidden">
        <div className="soft-dock mx-auto grid max-w-md grid-cols-5 gap-1 rounded-[1.35rem] px-1.5 py-2">
          {navItems.map((item) => {
            const active = activeSection === item.key;
            return (
              <Link
                key={item.href}
                aria-current={active ? "page" : undefined}
                className="flex flex-col items-center gap-1 px-1 py-1 text-[10px] font-medium text-on-surface-muted transition"
                href={item.href}
              >
                <Icon className={cn("text-[1.2rem]", active && "fill text-primary")} name={item.icon} />
                <span className={cn("h-1 w-1 rounded-full", active ? "bg-primary" : "bg-transparent")} />
                <span className={cn(active && "text-primary")}>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
