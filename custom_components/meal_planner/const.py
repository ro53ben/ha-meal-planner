"""Constants for the Meal Planner integration."""

from __future__ import annotations

DOMAIN = "meal_planner"
VERSION = "0.6.4"

STORAGE_KEY = f"{DOMAIN}.storage"
STORAGE_VERSION = 1

PANEL_URL = "meal-planner"
PANEL_TITLE = "Meal Planner"
PANEL_ICON = "mdi:silverware-fork-knife"
STATIC_URL_PATH = "/meal_planner_static"
FRONTEND_BUNDLE = "meal-planner-panel.js"

# Config / Options keys
CONF_CALENDAR_ENTITY = "calendar_entity"
CONF_HOLIDAY_CALENDAR_ENTITY = "holiday_calendar_entity"
CONF_EVENT_START_TIME = "event_start_time"
CONF_EVENT_END_TIME = "event_end_time"
CONF_HORIZON_DAYS = "horizon_days"
CONF_REMINDER_ENABLED = "reminder_enabled"
CONF_REMINDER_DAY = "reminder_day"
CONF_REMINDER_TIME = "reminder_time"
CONF_REMINDER_SNOOZE_MINUTES = "reminder_snooze_minutes"
CONF_REMINDER_NOTIFY_SERVICES = "reminder_notify_services"

# Defaults
DEFAULT_EVENT_START_TIME = "20:00"
DEFAULT_EVENT_END_TIME = "21:00"
DEFAULT_HORIZON_DAYS = 14
DEFAULT_REMINDER_ENABLED = True
DEFAULT_REMINDER_DAY = 6  # Sunday (0=Mon .. 6=Sun)
DEFAULT_REMINDER_TIME = "20:00"
DEFAULT_REMINDER_SNOOZE_MINUTES = 30

# Notification actions & tag
NOTIFICATION_TAG = "meal_planner_weekly_review"
ACTION_SNOOZE = "MEAL_PLANNER_SNOOZE"
ACTION_APPROVE = "MEAL_PLANNER_APPROVE"

# Standard tag vocabularies (users can also rely on these in UI)
PROTEIN_OPTIONS: tuple[str, ...] = (
    "chicken",
    "beef",
    "pork",
    "sausages",
    "lamb",
    "duck",
    "fish",
    "veggie",
    "none",
)

STARCH_OPTIONS: tuple[str, ...] = (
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
)

DRINK_OPTIONS: tuple[str, ...] = (
    "Soft Drink",
    "Beer",
    "White Wine",
    "Red Wine",
    "Any Wine",
    "Cocktails",
)

SLOT_OPTIONS: tuple[str, ...] = (
    "midweek",
    "sunday_roast",
    "weekend",
    "light",
    "wildcard",
)

SEASON_OPTIONS: tuple[str, ...] = (
    "all",
    "spring",
    "summer",
    "autumn",
    "winter",
)

WEEKDAY_NAMES: tuple[str, ...] = (
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
)

CALENDAR_MARKER_PREFIX = "[meal-planner:"
CALENDAR_MARKER_SUFFIX = "]"
