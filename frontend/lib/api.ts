import type {
  BalconyRead,
  DailyLogCreate,
  DailyLogRead,
  DailyLogUpdate,
  PlantDetailRead,
  PlantRead,
  PlantStatusHistoryRead,
  PlanterRead,
  PhotoEntryRead,
  PhotoUploadCreate,
  WateringEventCreate,
  WateringEventRead,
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
  if (typeof window !== "undefined") {
    return "/api/backend";
  }

  return (
    process.env.BACKEND_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://127.0.0.1:8000"
  ).replace(/\/$/, "") + "/api";
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      cache: "no-store",
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      "לא הצלחנו להתחבר לשרת הנתונים. ודא שה-backend רץ ושבוצעו migrate ו-seed.",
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

async function apiFetch<T>(path: string): Promise<T> {
  return apiRequest<T>(path);
}

export const balconyApi = {
  getBalcony: () => apiFetch<BalconyRead>("/balcony"),
  getPlanters: () => apiFetch<PlanterRead[]>("/planters"),
  getPlants: () => apiFetch<PlantRead[]>("/plants"),
  getPlant: (slug: string) => apiFetch<PlantDetailRead>(`/plants/${slug}`),
  getPlantStatusHistory: (slug: string) =>
    apiFetch<PlantStatusHistoryRead[]>(`/plants/${slug}/status-history`),
  getLogs: () => apiFetch<DailyLogRead[]>("/logs"),
  updateLog: (logId: number, payload: DailyLogUpdate) =>
    apiRequest<DailyLogRead>(`/logs/${logId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  createLog: (payload: DailyLogCreate) =>
    apiRequest<DailyLogRead>("/logs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getWateringEvents: () => apiFetch<WateringEventRead[]>("/watering-events"),
  createWateringEvent: (payload: WateringEventCreate) =>
    apiRequest<WateringEventRead>("/watering-events", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadPhotos: async (payload: PhotoUploadCreate) => {
    const formData = new FormData();
    formData.set("daily_log_id", String(payload.daily_log_id));
    if (payload.plant_id != null) {
      formData.set("plant_id", String(payload.plant_id));
    }
    if (payload.planter_id != null) {
      formData.set("planter_id", String(payload.planter_id));
    }
    if (payload.view_type) {
      formData.set("view_type", payload.view_type);
    }
    for (const file of payload.files) {
      formData.append("files", file);
    }

    const response = await fetch(`${getApiBaseUrl()}/photos`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      let message = `Request failed with status ${response.status}`;

      try {
        const body = (await response.json()) as { detail?: string };
        if (body?.detail) {
          message = body.detail;
        }
      } catch {
        // Ignore non-JSON error payloads.
      }

      throw new ApiError(message, response.status);
    }

    return response.json() as Promise<PhotoEntryRead[]>;
  },
};
