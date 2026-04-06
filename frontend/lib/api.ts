import type {
  BalconyRead,
  PlantDetailRead,
  PlantRead,
  PlantStatusHistoryRead,
  PlanterRead,
} from "@/lib/types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function getApiBaseUrl() {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
}

async function apiFetch<T>(path: string): Promise<T> {
  const url = `${getApiBaseUrl()}/api${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });
  } catch {
    throw new ApiError(
      `לא הצלחנו להתחבר לשרת הנתונים ב-${getApiBaseUrl()}. ודא שה-backend רץ ושבוצעו migrate ו-seed.`,
      503,
    );
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;

    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload?.detail) {
        message = payload.detail;
      }
    } catch {
      // Ignore non-JSON error payloads.
    }

    throw new ApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

export const balconyApi = {
  getBalcony: () => apiFetch<BalconyRead>("/balcony"),
  getPlanters: () => apiFetch<PlanterRead[]>("/planters"),
  getPlants: () => apiFetch<PlantRead[]>("/plants"),
  getPlant: (slug: string) => apiFetch<PlantDetailRead>(`/plants/${slug}`),
  getPlantStatusHistory: (slug: string) =>
    apiFetch<PlantStatusHistoryRead[]>(`/plants/${slug}/status-history`),
};
