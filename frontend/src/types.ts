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
  drinks: string[];
  category: "home" | "takeaway";
  allowed_days: number[];
  allow_bank_holidays: boolean;
  is_wildcard: boolean;
  seasons: string[];
  active: boolean;
  notes: string;
  stats?: DishStats;
}

export interface DayRule {
  weekday: number;
  pinned_dish_id: string | null;
}

export interface WeeklyTargets {
  min_fish_per_week: number;
  max_wildcards_per_week: number;
  min_repeat_gap_days: number;
  protein_repeat_gaps?: Record<string, number>;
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
  holiday_calendar_entity: string;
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
  holidays: Record<string, string>;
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
  "sausages",
  "lamb",
  "duck",
  "fish",
  "veggie",
  "none",
] as const;

export const STARCH_OPTIONS = [
  "chips",
  "roast potatoes",
  "new potatoes",
  "potato slices",
  "mash",
  "croquettes",
  "pasta",
  "noodles",
  "rice",
  "pastry",
  "bread",
  "garlic bread",
  "none",
] as const;

export const DRINK_OPTIONS = [
  "Soft Drink",
  "Beer",
  "White Wine",
  "Red Wine",
  "Any Wine",
  "Cocktails",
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

export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function formatAllowedDays(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return "Every day";
  if (sorted.length === 0) return "None";
  // Detect single contiguous range (e.g. Tue–Fri)
  if (
    sorted.length >= 3 &&
    sorted[sorted.length - 1] - sorted[0] === sorted.length - 1
  ) {
    return `${WEEKDAY_SHORT[sorted[0]]}–${WEEKDAY_SHORT[sorted[sorted.length - 1]]}`;
  }
  return sorted.map((d) => WEEKDAY_SHORT[d]).join(", ");
}
