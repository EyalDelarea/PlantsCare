import type {
  AIAnalysisRead,
  BalconyRead,
  DailyLogCreate,
  DailyLogRead,
  DailyLogUpdate,
  FollowupAnswerCreate,
  HeatWaveSettings,
  PlantDetailRead,
  PlantGalleryEntryRead,
  PlantRead,
  PlantStatusHistoryRead,
  PlantUpdate,
  PlanterRead,
  PhotoEntryRead,
  PhotoUploadCreate,
  SystemSettings,
  User,
  WateringEventCreate,
  WateringEventRead,
} from "@/lib/types";
import { clearToken, getToken } from "@/lib/auth-token";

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

async function apiRequest<T>(
  path: string,
  init?: RequestInit & { skipAuth?: boolean },
): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  let response: Response;
  const headers = new Headers(init?.headers ?? {});
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;

  headers.set("Accept", "application/json");
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = init?.skipAuth ? null : getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    const fetchInit = init ? { ...init } : {};
    delete (fetchInit as RequestInit & { skipAuth?: boolean }).skipAuth;
    response = await fetch(url, {
      cache: "no-store",
      ...fetchInit,
      headers,
    });
  } catch {
    throw new ApiError(
      "לא הצלחנו להתחבר לשרת הנתונים. ודא שה-backend רץ ושבוצעו migrate ו-seed.",
      503,
    );
  }

  if (response.status === 401) {
    clearToken();
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
    throw new ApiError("פג תוקף ההתחברות. אנא התחבר מחדש.", 401);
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
  updatePlant: (slug: string, payload: PlantUpdate) =>
    apiRequest<PlantDetailRead>(`/plants/${slug}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getPlantGallery: (slug: string, offset: number, limit = 20) =>
    apiFetch<PlantGalleryEntryRead[]>(`/plants/${slug}/gallery?offset=${offset}&limit=${limit}`),
  getPlantAnalyses: (slug: string) =>
    apiFetch<AIAnalysisRead[]>(`/plants/${slug}/analyses`),
  analyseAllPhotos: (slug: string) =>
    apiRequest<Array<{ analysis_id: number; plant_id: number; log_id: number | null }>>(
      `/plants/${slug}/analyse`,
      { method: "POST" },
    ),
  getPlantStatusHistory: (slug: string) =>
    apiFetch<PlantStatusHistoryRead[]>(`/plants/${slug}/status-history`),
  getAnalysis: (analysisId: number) =>
    apiFetch<AIAnalysisRead>(`/analyses/${analysisId}`),
  retryAnalysis: (analysisId: number) =>
    apiRequest<AIAnalysisRead>(`/analyses/${analysisId}/retry`, {
      method: "POST",
    }),
  submitFollowupAnswer: (analysisId: number, payload: FollowupAnswerCreate) =>
    apiRequest<AIAnalysisRead>(`/analyses/${analysisId}/followup-answers`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getLogs: () => apiFetch<DailyLogRead[]>("/logs"),
  getLog: (logId: number) => apiFetch<DailyLogRead>(`/logs/${logId}`),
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
  deleteWateringEvent: (eventId: number): Promise<void> =>
    apiRequest<void>(`/watering-events/${eventId}`, { method: "DELETE" }),
  deletePhoto: (photoId: number): Promise<void> =>
    apiRequest<void>(`/photos/${photoId}`, { method: "DELETE" }),
  uploadPhotos: async (payload: PhotoUploadCreate) => {
    const formData = new FormData();
    if (payload.daily_log_id != null) {
      formData.set("daily_log_id", String(payload.daily_log_id));
    }
    if (payload.plant_id != null) {
      formData.set("plant_id", String(payload.plant_id));
    }
    if (payload.planter_id != null) {
      formData.set("planter_id", String(payload.planter_id));
    }
    if (payload.view_type) {
      formData.set("view_type", payload.view_type);
    }
    if (payload.capture_date) {
      formData.set("capture_date", payload.capture_date);
    }
    for (const file of payload.files) {
      formData.append("files", file);
    }
    return apiRequest<PhotoEntryRead[]>("/photos", {
      method: "POST",
      body: formData,
    });
  },
};

export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<{ access_token: string; token_type: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
      skipAuth: true,
    }),
  me: () => apiFetch<User>("/me"),
  getSettings: () => apiFetch<SystemSettings>("/settings"),
};

export const systemSettingsApi = {
  get: () => apiFetch<HeatWaveSettings>("/system-settings"),
  update: (payload: HeatWaveSettings) =>
    apiRequest<HeatWaveSettings>("/system-settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};

export const importApi = {
  createLog: (date: string, notes: string, plantIds: number[]) =>
    apiRequest<DailyLogRead>("/logs", {
      method: "POST",
      body: JSON.stringify({
        date,
        user_notes: notes || null,
        plant_ids: plantIds,
      } satisfies DailyLogCreate),
    }),

  uploadPhoto: (file: File, plantId: number, captureDate: string, logId: number, queueAnalysis = true) =>
    apiRequest<PhotoEntryRead[]>("/photos", {
      method: "POST",
      body: (() => {
        const fd = new FormData();
        fd.set("plant_id", String(plantId));
        fd.set("capture_date", captureDate);
        fd.set("daily_log_id", String(logId));
        fd.set("queue_analysis", String(queueAnalysis));
        fd.append("files", file);
        return fd;
      })(),
    }),

  queueBatchAnalysis: (items: Array<{ plant_id: number; log_id: number | null }>, staggerSeconds = 30) =>
    apiRequest<Array<{ analysis_id: number; plant_id: number; eta_seconds: number }>>(
      "/analyses/queue-batch",
      {
        method: "POST",
        body: JSON.stringify({ items, stagger_seconds: staggerSeconds }),
      },
    ),

  createWateringEvent: (plantId: number, date: string, logId: number) =>
    apiRequest<WateringEventRead>("/watering-events", {
      method: "POST",
      body: JSON.stringify({
        plant_id: plantId,
        date,
        daily_log_id: logId,
        watered: true,
      } satisfies WateringEventCreate),
    }),
};
