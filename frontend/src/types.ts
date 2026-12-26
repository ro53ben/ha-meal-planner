export interface HomeAssistant {
  states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }>;
  connection: {
    sendMessagePromise<T = unknown>(message: Record<string, unknown>): Promise<T>;
    subscribeMessage<T = unknown>(
      callback: (msg: T) => void,
      subscribeMessage: Record<string, unknown>
    ): Promise<() => Promise<void>>;
  };
  callWS<T = unknown>(message: Record<string, unknown>): Promise<T>;
}

export interface DishStats {
  times_eaten: number;
  last_eaten: string | null;
  days_since: number | null;
}

export interface Dish {
  id: string;
  name: string;
  proteins: string[];
  starches: string[];
  slots: string[];
  seasons: string[];
  active: boolean;
  notes: string;
  stats?: DishStats;
}

export interface DayRule {
  weekday: number;
  slot: string;
  pinned_dish_id: string | null;
}

export interface WeeklyTargets {
  min_fish_per_week: number;
  max_wildcards_per_week: number;
  min_repeat_gap_days: number;
}

export interface PlanEntry {
  date: string;
  planned_dish_id: string | null;
  planned_custom_text: string | null;
  actual_dish_id: string | null;
  actual_custom_text: string | null;
  status: "planned" | "eaten" | "swapped" | "skipped";
  locked: boolean;
  calendar_event_uid: string | null;
}

export interface PlannerSettings {
  calendar_entity: string;
  event_start_time: string;
  event_end_time: string;
  last_calendar_sync: string | null;
  last_review_confirmed_week: string | null;
}

export interface PlannerSnapshot {
  today: string;
  horizon_days: number;
  dishes: Dish[];
  day_rules: DayRule[];
  weekly_targets: WeeklyTargets;
  entries: Record<string, PlanEntry>;
  warnings: Record<string, string[]>;
  settings: PlannerSettings;
}

export interface SwapSuggestion {
  dish_id: string;
  name: string;
  proteins: string[];
  starches: string[];
  score: number;
  warnings: string[];
  days_since_last: number | null;
}

export const PROTEIN_OPTIONS = [
  "chicken",
  "beef",
  "pork",
  "lamb",
  "duck",
  "fish",
  "veggie",
  "none",
] as const;

export const STARCH_OPTIONS = [
  "chips",
  "potatoes",
  "pasta",
  "rice",
  "pastry",
  "bread",
  "none",
] as const;

export const SLOT_OPTIONS = [
  "midweek",
  "sunday_roast",
  "weekend",
  "light",
  "wildcard",
] as const;

export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const SLOT_LABELS: Record<string, string> = {
  midweek: "Midweek",
  sunday_roast: "Sunday Roast",
  weekend: "Weekend",
  light: "Light Tea",
  wildcard: "Wildcard",
};
