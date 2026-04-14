import { NewLogFlow } from "@/components/logs/new-log-flow";
import { ReadState } from "@/components/read-state";
import { balconyApi } from "@/lib/api";

export default async function NewLogPage({
  searchParams,
}: {
  searchParams?: Promise<{ plant?: string; planter?: string }>;
}) {
  try {
    const resolvedParams = await searchParams;
    const [planters, plants] = await Promise.all([
      balconyApi.getPlanters(),
      balconyApi.getPlants(),
    ]);

    const initialPlantSlug = resolvedParams?.plant;
    const initialPlantDetail = initialPlantSlug
      ? await balconyApi.getPlant(initialPlantSlug)
      : null;
    const derivedPlanterId =
      resolvedParams?.planter ??
      (initialPlantDetail?.planter_id != null ? String(initialPlantDetail.planter_id) : undefined);

    return (
      <NewLogFlow
        initialPlantDetail={initialPlantDetail}
        initialPlantSlug={initialPlantSlug}
        initialPlanterId={derivedPlanterId}
        planters={planters}
        plants={plants}
      />
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "לא הצלחנו לפתוח את מסך הצילום.";

    return (
      <ReadState
        title="לא הצלחנו לפתוח את מסך הצילום"
        description={message}
      />
    );
  }
}
