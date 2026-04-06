import { notFound } from "next/navigation";

import { StatusPill } from "@/components/ui/status-pill";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getPlantInspectionSteps, getPlanterById, getPlantsByPlanter } from "@/lib/mock-data";

export default function PlanterDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const planter = getPlanterById(params.id);

  if (!planter) {
    notFound();
  }

  const planterPlants = getPlantsByPlanter(planter.id);

  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-metric text-sm font-semibold uppercase tracking-[0.25em] text-primary">
            {planter.location}
          </p>
          <h1 className="mt-3 font-headline text-4xl font-extrabold tracking-tight md:text-5xl">
            {planter.title}
          </h1>
          <p className="mt-3 max-w-3xl text-lg text-on-surface-muted">
            בחר את הצמח שברצונך לצלם. אחר כך נעבור ישר למסך צילום חי, ואז לשאלת אימות אם יהיה צורך.
          </p>
        </div>
        <Button href="/dashboard" variant="secondary">
          <Icon name="arrow_forward" />
          חזרה ליעדים
        </Button>
      </section>

      <section className="rounded-[2rem] bg-surface-low p-5 shadow-paper md:p-6">
        <div className="grid gap-5">
          {planterPlants.map((plant) => (
            <div key={plant.id} className="paper-soft overflow-hidden rounded-[1.8rem]">
              <div className="grid gap-5 p-5 md:grid-cols-[188px_1fr_auto] md:items-center">
                <img
                  alt={plant.nameHe}
                  className="aspect-square w-full rounded-[1.35rem] object-cover"
                  src={plant.image}
                />

                <div>
                  <p className="text-sm text-on-surface-muted">עמדה {plant.positionLabel}</p>
                  <h2 className="mt-2 font-headline text-2xl font-extrabold">{plant.nameHe}</h2>
                  <div className="mt-3">
                    <StatusPill status={plant.status} />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                    {plant.aiSummary}
                  </p>
                  <div className="mt-4 rounded-[1.2rem] bg-surface p-4">
                    <p className="text-metric text-xs uppercase tracking-[0.24em] text-primary">
                      שאלת אימות אופיינית
                    </p>
                    <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                      {getPlantInspectionSteps(plant)[2]?.note}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 md:min-w-[11rem]">
                  <Button className="w-full" href={`/logs/new?planter=${planter.id}&plant=${plant.id}`}>
                    <Icon name="photo_camera" />
                    צלם עכשיו
                  </Button>
                  <Button className="w-full" href={`/plants/${plant.id}`} variant="secondary">
                    <Icon name="visibility" />
                    פרטי הצמח
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="assistant-wash rounded-[2rem] p-6">
        <div className="flex items-center gap-3">
          <Icon className="text-tertiary" filled name="auto_awesome" />
          <h2 className="font-headline text-2xl font-extrabold text-caution">מה ה-AI יעשה כאן?</h2>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="paper-soft rounded-[1.4rem] p-4 text-sm leading-6">
            קודם הוא יוודא שרואים את כל הצמח או את האזור הבעייתי.
          </div>
          <div className="paper-soft rounded-[1.4rem] p-4 text-sm leading-6">
            אם חסר משהו, הוא יבקש ממך לאמת פרט קטן או לצלם שוב.
          </div>
          <div className="paper-soft rounded-[1.4rem] p-4 text-sm leading-6">
            רק אחרי זה הוא ימשיך להערכה ולהמלצה.
          </div>
        </div>
      </section>
    </div>
  );
}
