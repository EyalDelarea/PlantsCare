export type HealthStatus =
  | "ללא נתונים"
  | "חיוני"
  | "מעקב"
  | "צמא"
  | "עומס חום"
  | "דישון"
  | "לא ודאי";

export type LogEventTag =
  | "fertilized"
  | "repotted"
  | "treated_for_pests"
  | "new_plant_added"
  | "pruned";

export interface PlantStatusHistoryRead {
  id: number;
  plant_id: number;
  status: string;
  label: string | null;
  note: string | null;
  tone: string | null;
  date: string;
  source: string;
}

export interface CareProfileRead {
  id: number;
  species: string;
  light: string | null;
  watering: string | null;
  heat: string | null;
  toxicity: string | null;
  notes: string[];
  followup_question_templates: Record<string, unknown> | null;
  source_version: string | null;
}

export interface MetricsRead {
  temperature_c: number | null;
  soil_moisture_pct: number | null;
  sun_hours: number | null;
}

export interface PlanterRefRead {
  id: number;
  name: string;
  order_index: number;
  location_description: string | null;
}

export interface PlantGalleryEntryRead {
  id: number;
  image_url: string;
  thumbnail_url: string | null;
  capture_date: string | null;
  view_type: string | null;
  uploaded_at: string | null;
}

export interface PlantRead {
  id: number;
  slug: string;
  planter_id: number;
  planter_name: string | null;
  position_index: number;
  position_label: string;
  name_en: string;
  name_he: string;
  species: string;
  planted_at: string | null;
  status: HealthStatus | string;
  image: string | null;
  last_watered: string | null;
  last_checked_at?: string | null;
  ai_summary: string | null;
  location: string;
  toxicity_warning?: string | null;
  care_warning?: string | null;
}

export interface AIAnalysisRead {
  id: number;
  status: "pending" | "running" | "done" | "error";
  error_message: string | null;
  ai_summary: string | null;
  observations: string[];
  issues: string[];
  recommended_action: string | null;
  uncertainty: string | null;
  confidence: number | null;
  follow_up_questions: Array<
    | string
    | {
        question?: string | null;
        reason?: string | null;
        options?: string[];
      }
  >;
  request_better_photo: boolean;
  observed_changes?: string | null;
  created_at: string;
}

export interface FollowupAnswerCreate {
  answer_text: string;
  question_text?: string | null;
}

export interface WateringHistoryRead {
  id: number;
  date: string;
  watered: boolean;
  notes: string | null;
}

export interface PlantDetailRead extends PlantRead {
  analysis_id: number | null;
  analysis_status: string | null;
  trend?: string | null;
  planter: PlanterRefRead | null;
  active: boolean;
  toxicity_warning: string | null;
  ai_monitoring_rules: Record<string, unknown> | null;
  gallery: PlantGalleryEntryRead[];
  observations: string[];
  issues: string[];
  recommended_action: string | null;
  confidence: number | null;
  uncertainty: string | null;
  observed_changes?: string | null;
  follow_up_questions: string[];
  request_better_photo: boolean;
  care_profile: CareProfileRead | null;
  metrics: MetricsRead | null;
  timeline: PlantStatusHistoryRead[];
  watering_history: WateringHistoryRead[];
}

export interface PlantUpdate {
  planted_at?: string | null;
}

export interface PlanterRead {
  id: number;
  balcony_id: number;
  name: string;
  order_index: number;
  location_description: string | null;
  notes: string | null;
  ai_notes: string[];
  status: HealthStatus | string;
  summary: string | null;
  plants: PlantRead[];
}

export interface BalconyRead {
  id: number;
  name: string;
  location: string;
  orientation: string;
  planters: PlanterRead[];
}

export interface LogPlantRead {
  id: number;
  slug: string;
  name_he: string;
  name_en: string;
  planter_id: number;
  planter_name: string | null;
  position_index: number;
  position_label: string;
}

export interface WateringEventRead {
  id: number;
  user_id: number;
  date: string;
  plant_id: number | null;
  planter_id: number | null;
  daily_log_id: number | null;
  watered: boolean;
  until_runoff: boolean;
  notes: string | null;
  plant_slug: string | null;
  plant_name_he: string | null;
  planter_name: string | null;
}

export interface DailyLogRead {
  id: number;
  user_id: number;
  date: string;
  summary: string | null;
  user_notes: string | null;
  event_tags: LogEventTag[] | null;
  temperature_c: number | null;
  completion_status: string;
  created_at: string;
  plants: LogPlantRead[];
  watering_events: WateringEventRead[];
  photo_urls: string[];
  photo_count: number;
}

export interface PhotoEntryRead {
  id: number;
  daily_log_id: number | null;
  plant_id: number | null;
  planter_id: number | null;
  analysis_id: number | null;
  storage_key: string;
  image_url: string | null;
  thumbnail_url: string | null;
  mime_type: string;
  capture_date: string | null;
  view_type: string | null;
  uploaded_at: string;
}

export interface DailyLogCreate {
  date: string;
  summary?: string | null;
  user_notes?: string | null;
  event_tags?: LogEventTag[];
  temperature_c?: number | null;
  completion_status?: string;
  plant_ids: number[];
  photo_ids?: number[];
}

export interface DailyLogUpdate {
  date?: string;
  summary?: string | null;
  user_notes?: string | null;
  event_tags?: LogEventTag[];
  temperature_c?: number | null;
  completion_status?: string;
  plant_ids?: number[];
  photo_ids?: number[];
}

export interface WateringEventCreate {
  date: string;
  plant_id?: number | null;
  planter_id?: number | null;
  daily_log_id?: number | null;
  watered?: boolean;
  until_runoff?: boolean;
  notes?: string | null;
}

export interface PhotoUploadCreate {
  capture_date?: string | null;
  daily_log_id?: number | null;
  plant_id?: number | null;
  planter_id?: number | null;
  view_type?: string | null;
  files: File[];
}

export interface User {
  id: number;
  username: string;
  created_at: string;
}

export interface SystemSettings {
  ai_provider: string;
  heat_wave_active?: boolean;
}

export interface HeatWaveSettings {
  heat_wave_active: boolean;
}

// ── Historical Import ──────────────────────────────────────────────────

export type PhotoImportStatus = "idle" | "uploading" | "done" | "error";

export interface ImportPhotoState {
  id: string;           // client-side uuid for React keys
  file: File;
  previewUrl: string;
  plantId: number | null;
  status: PhotoImportStatus;
  errorMessage: string | null;
  photoEntryId: number | null;
}

export interface DayBucketData {
  date: string;         // YYYY-MM-DD, user-editable
  photos: ImportPhotoState[];
  wateredPlantIds: Set<number>;
  notes: string;
  logId: number | null; // set after log is created
  logError: string | null;
}
