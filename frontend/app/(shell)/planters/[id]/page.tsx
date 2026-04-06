import { ReadState } from "@/components/read-state";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusPill } from "@/components/ui/status-pill";
import { balconyApi } from "@/lib/api";
import { getPlantInspectionSteps } from "@/lib/inspection";
import type { HealthStatus, PlanterRead } from "@/lib/types";

function getLatestWatered(planter: PlanterRead) {
  return [...planter.plants]
    .map((plant) => plant.last_watered)
    .filter((date): date is string => Boolean(date))
    .sort((left, right) => new Date(right).getTime() - new Date(left).getTime())[0];
}

export default async function PlanterDetailPage({
  params,
}: {
  params: { id: string };
}) {
  try {
    const planters = await balconyApi.getPlanters();
    const planter = planters.find((item) => String(item.id) === params.id);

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
      <div className="space-y-10">
        <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-metric text-sm font-semibold uppercase tracking-[0.25em] text-primary">
              {planter.location_description ?? "אדנית פעילה"}
            </p>
            <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
              {planter.name}
            </h1>
            <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
              בחר את הצמח שברצונך לצלם. אחר כך נעבור ישר למסך צילום חי, ורק אם יחסר משהו נבקש
              עוד זווית או תשובה קצרה.
            </p>
          </div>
          <Button href="/dashboard" variant="secondary">
            <Icon name="arrow_forward" />
            חזרה ליעדים
          </Button>
        </section>

        <section className="rounded-[2rem] bg-surface-low p-5 shadow-paper md:p-6">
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
                <div key={plant.id} className="paper-soft overflow-hidden rounded-[1.8rem]">
                  <div className="grid gap-5 p-5 md:grid-cols-[188px_1fr_auto] md:items-center">
                    {plant.image ? (
                      <img
                        alt={plant.name_he}
                        className="aspect-square w-full rounded-[1.35rem] object-cover"
                        src={plant.image}
                      />
                    ) : (
                      <div className="aspect-square w-full rounded-[1.35rem] bg-surface-plain" />
                    )}

                    <div>
                      <p className="text-sm text-on-surface-muted">עמדה {plant.position_label}</p>
                      <h2 className="mt-2 font-headline text-2xl font-extrabold">{plant.name_he}</h2>
                      <div className="mt-3">
                        <StatusPill status={plant.status as HealthStatus} />
                      </div>
                      <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                        {plant.ai_summary ?? "עדיין אין לצמח הזה היסטוריית בדיקות שמורה."}
                      </p>
                      <div className="mt-4 rounded-[1.2rem] bg-surface p-4">
                        <p className="text-metric text-xs uppercase tracking-[0.24em] text-primary">
                          שאלת אימות אופיינית
                        </p>
                        <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                          {inspectionSteps[2]?.note}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 md:min-w-[11rem]">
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

        <section className="assistant-wash rounded-[2rem] p-6">
          <div className="flex items-center gap-3">
            <Icon className="text-tertiary" filled name="auto_awesome" />
            <h2 className="font-headline text-2xl font-extrabold text-caution">איך התיעוד ייכנס כאן?</h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {(planter.ai_notes.length > 0
              ? planter.ai_notes.slice(0, 3)
              : [
                  "קודם הוא יוודא שרואים את כל הצמח או את האזור הבעייתי.",
                  "אם חסר משהו, הוא יבקש ממך לאמת פרט קטן או לצלם שוב.",
                  "רק אחרי זה הוא ימשיך להערכה ולהמלצה.",
                ]
            ).map((note, index) => (
              <div key={note} className="paper-soft rounded-[1.4rem] p-4 text-sm leading-6">
                {index + 1}. {note}
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <div className="rounded-[1.4rem] bg-surface-plain p-4">
              <p className="text-sm text-on-surface-muted">צמחים</p>
              <p className="mt-2 text-2xl font-extrabold text-primary">{planter.plants.length}</p>
            </div>
            <div className="rounded-[1.4rem] bg-surface-plain p-4">
              <p className="text-sm text-on-surface-muted">סטטוס</p>
              <p className="mt-2 text-2xl font-extrabold text-primary">{planter.status}</p>
            </div>
            <div className="rounded-[1.4rem] bg-surface-plain p-4">
              <p className="text-sm text-on-surface-muted">השקיה אחרונה</p>
              <p className="mt-2 text-2xl font-extrabold text-primary">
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
