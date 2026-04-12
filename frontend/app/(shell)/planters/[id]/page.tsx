import Link from "next/link";
import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import { getPlantInspectionSteps } from "@/lib/inspection";
import type { HealthStatus, PlanterRead } from "@/lib/types";
import { relativeDays } from "@/lib/utils";

function getLatestWatered(planter: PlanterRead) {
  return [...planter.plants]
    .map((plant) => plant.last_watered)
    .filter((date): date is string => Boolean(date))
    .sort((left, right) => new Date(right).getTime() - new Date(left).getTime())[0];
}

export default async function PlanterDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const planters = await balconyApi.getPlanters();
    const planter = planters.find((item) => String(item.id) === id);

    if (!planter) {
      return (
        <ReadState
          title="האדנית לא נמצאה"
          description="ה-API לא החזיר אדנית תואמת. ייתכן שהקישור ישן או שאין עדיין seed לנתון הזה."
          actions={
            <>
              <Button href="/planters">
                <Icon name="table_bar" />
                חזרה לאדניות
              </Button>
              <Button href="/dashboard" variant="secondary">
                <Icon name="arrow_forward" />
                לדשבורד
              </Button>
            </>
          }
        />
      );
    }

    const latestWatered = getLatestWatered(planter);

    return (
      <div className="space-y-6 md:space-y-8">
        <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-metric text-xs font-medium tracking-[0.18em] text-on-surface-muted">
              {planter.location_description ?? "אדנית פעילה"}
            </p>
            <h1 className="mt-2 font-headline text-2xl font-extrabold tracking-tight sm:text-3xl">
              {planter.name}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-muted sm:text-base">
              בחר את הצמח שברצונך לצלם. אחר כך נעבור ישר למסך צילום חי, ורק אם יחסר משהו נבקש
              עוד זווית או תשובה קצרה.
            </p>
          </div>
          <Button className="w-full sm:w-auto" href="/dashboard" variant="secondary">
            <Icon name="arrow_forward" />
            חזרה ליעדים
          </Button>
        </section>

        <section className="white-card rounded-[14px] p-4 shadow-paper sm:p-5">
          <div className="grid gap-5">
            {planter.plants.map((plant) => {
              const inspectionSteps = getPlantInspectionSteps({
                ...plant,
                planter: {
                  id: planter.id,
                  name: planter.name,
                  order_index: planter.order_index,
                  location_description: planter.location_description,
                },
                issues: [],
              });

              return (
                <div key={plant.id} className="paper-soft overflow-hidden rounded-[14px]">
                  <div className="grid gap-4 p-4 md:grid-cols-[164px_minmax(0,1fr)_auto] md:items-center md:p-5">
                    <Link href={`/plants/${plant.slug}`} className="block">
                      {plant.image ? (
                        <img
                          alt={plant.name_he}
                          className="aspect-square w-full rounded-[12px] object-cover"
                          src={plant.image}
                        />
                      ) : (
                        <div className="aspect-square w-full rounded-[12px] bg-surface-low" />
                      )}
                    </Link>

                    <div className="min-w-0">
                      <p className="text-sm text-on-surface-muted">עמדה {plant.position_label}</p>
                      <Link href={`/plants/${plant.slug}`}>
                        <h2 className="mt-2 font-headline text-xl font-extrabold sm:text-2xl">{plant.name_he}</h2>
                      </Link>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <StatusPill status={plant.status as HealthStatus} />
                        {plant.toxicity_warning && (
                          <div className="flex items-center gap-2 rounded-[1rem] border border-error/30 bg-error/10 px-4 py-3 text-sm font-semibold text-error">
                            <span>⚠</span>
                            <span>{plant.toxicity_warning}</span>
                          </div>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-on-surface-muted">
                        {plant.last_checked_at
                          ? `נבדק ${relativeDays(plant.last_checked_at)}`
                          : "לא נבדק עדיין"}
                      </p>
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-on-surface-muted">
                        {plant.ai_summary ?? "עדיין אין לצמח הזה היסטוריית בדיקות שמורה."}
                      </p>
                      <div className="mt-4 rounded-[12px] bg-surface p-4">
                        <p className="text-metric text-xs font-medium tracking-[0.18em] text-primary">
                          שאלת אימות אופיינית
                        </p>
                        <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                          {inspectionSteps[2]?.note}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 md:min-w-[10.5rem]">
                      <Button className="w-full" href={`/logs/new?planter=${planter.id}&plant=${plant.slug}`}>
                        <Icon name="photo_camera" />
                        צלם עכשיו
                      </Button>
                      <Button className="w-full" href={`/plants/${plant.slug}`} variant="secondary">
                        <Icon name="visibility" />
                        פרטי הצמח
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="assistant-wash rounded-[1.45rem] p-4 md:p-5">
          <div className="flex items-center gap-3">
            <Icon className="text-tertiary" filled name="auto_awesome" />
            <h2 className="font-headline text-xl font-extrabold text-caution sm:text-2xl">איך התיעוד ייכנס כאן?</h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {(planter.ai_notes.length > 0
              ? planter.ai_notes.slice(0, 3)
              : [
                  "קודם הוא יוודא שרואים את כל הצמח או את האזור הבעייתי.",
                  "אם חסר משהו, הוא יבקש ממך לאמת פרט קטן או לצלם שוב.",
                  "רק אחרי זה הוא ימשיך להערכה ולהמלצה.",
                ]
            ).map((note, index) => (
              <div key={note} className="paper-soft rounded-[12px] p-4 text-sm leading-6">
                {index + 1}. {note}
              </div>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-[12px] bg-white/80 p-4">
              <p className="text-sm text-on-surface-muted">צמחים</p>
              <p className="mt-2 text-xl font-extrabold text-primary sm:text-2xl">{planter.plants.length}</p>
            </div>
            <div className="rounded-[12px] bg-white/80 p-4">
              <p className="text-sm text-on-surface-muted">סטטוס</p>
              <div className="mt-2">
                <StatusPill status={planter.status} />
              </div>
            </div>
            <div className="col-span-2 rounded-[12px] bg-white/80 p-4 sm:col-span-1">
              <p className="text-sm text-on-surface-muted">השקיה אחרונה</p>
              <p className="mt-2 text-xl font-extrabold text-primary sm:text-2xl">
                {latestWatered ? new Date(latestWatered).toLocaleDateString("he-IL") : "לא ידוע"}
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לטעון את פרטי האדנית.";

    return (
      <ReadState
        title="לא הצלחנו לטעון את פרטי האדנית"
        description={message}
        actions={
          <>
            <Button href="/planters">חזרה לאדניות</Button>
            <Button href="/dashboard" variant="secondary">
              חזרה לדשבורד
            </Button>
          </>
        }
      />
    );
  }
}
