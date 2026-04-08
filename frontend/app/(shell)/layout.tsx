import { Suspense } from "react";

import { RequireAuth } from "@/components/auth/require-auth";
import { AppShell } from "@/components/shell/app-shell";
import { balconyApi } from "@/lib/api";

export const dynamic = "force-dynamic";

async function BalconyName() {
  const balcony = await balconyApi.getBalcony();
  return <>{balcony.name}</>;
}

function BalconyNameSkeleton() {
  return (
    <span
      aria-hidden
      className="inline-block h-[1em] w-28 animate-pulse rounded bg-primary/20 align-middle"
    />
  );
}

export default function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequireAuth>
      <AppShell
        balconyNameSlot={
          <Suspense fallback={<BalconyNameSkeleton />}>
            <BalconyName />
          </Suspense>
        }
      >
        {children}
      </AppShell>
    </RequireAuth>
  );
}
