export type HealthStatus =
  | "חיוני"
  | "מעקב"
  | "צמא"
  | "עומס חום"
  | "דישון"
  | "לא ודאי";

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
  status: HealthStatus | string;
  image: string | null;
  last_watered: string | null;
  ai_summary: string | null;
  location: string;
}

export interface PlantDetailRead extends PlantRead {
  planter: PlanterRefRead | null;
  active: boolean;
  toxicity_warning: string | null;
  ai_monitoring_rules: Record<string, unknown> | null;
  gallery: string[];
  observations: string[];
  issues: string[];
  recommended_action: string | null;
  confidence: number | null;
  uncertainty: string | null;
  follow_up_questions: string[];
  care_profile: CareProfileRead | null;
  metrics: MetricsRead | null;
  timeline: PlantStatusHistoryRead[];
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
