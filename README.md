# Meal Planner for Home Assistant

A self-hosted, multi-user **Meal Planner** custom integration for Home Assistant with a mobile-first sidebar panel, constraint-based weekly rotation engine, Google/HA Calendar sync, and actionable weekly review reminders with snooze.

## Features (V1)

- **Built-in Sidebar Panel (Mobile-First):** Accessible to all Home Assistant users via the HA Companion App or browser, with live multi-user sync over WebSockets and automatic Light/Dark theme support.
- **Smart Rotation Engine:**
  - Respects configurable **day-of-week slots** (e.g. Monday = Light Tea, Tue–Fri = Midweek, Saturday = Weekend, Sunday = Sunday Roast).
  - Avoids **back-to-back proteins** (e.g. no chicken two days in a row) and **back-to-back starches** (e.g. no chips two days in a row), checking bidirectionally against locked/adjacent days.
  - Prioritises least-recently-eaten dishes based on *actual* meal history, plus soft weekly balance targets (e.g. fish/week, wildcards/week).
- **Mood / Availability Toggles:** One-tap **Active / Resting** switch per dish to bring meals in or out of rotation without deleting them.
- **Actual Meal Tracking:** Mark meals as eaten, log what you actually had (e.g. takeaway), and optionally bump the planned meal to tomorrow.
- **Calendar Sync & Legacy Importer:**
  - Syncs your active planning window directly to any Home Assistant `calendar.*` entity (Google Calendar, Local Calendar, CalDAV) using Home Assistant's built-in calendar integration — no extra OAuth setup required.
  - Includes a one-click **Import from Calendar** tool to seed your Dish Library from an existing Menu calendar.
- **Weekly Review Reminder + Snooze:** Configurable notification (default **Sunday 20:00**) sent to selected HA Companion App devices with **Review Menu** (deep-link), **Snooze 30m** (repeatable), and **Looks Good** (clears across all household devices).
- **Home Assistant Entities:** Exposes `sensor.meal_planner_tonight` and `sensor.meal_planner_tomorrow` for dashboards and voice assistants.

## Installation

### HACS (Custom Repository)
1. In Home Assistant, open **HACS → Integrations → ⋮ → Custom repositories**.
2. Add this repository URL with category **Integration**.
3. Install **Meal Planner** and restart Home Assistant.

### Manual
Copy `custom_components/meal_planner` into your Home Assistant `config/custom_components/` directory and restart Home Assistant.

## Setup

1. Go to **Settings → Devices & Services → Add Integration → Meal Planner**.
2. Optionally choose your target calendar (e.g. `calendar.ha_menu`), event start/end times (default `20:00–21:00`), planning horizon, and weekly review reminder settings.
3. Open **Meal Planner** from the Home Assistant sidebar.
4. To migrate from an existing calendar, open the **History & Rules** tab → **Import Dishes from Calendar**, select your legacy calendar, and click **Import Dishes**. Review the auto-detected protein/starch/slot tags in the **Dishes** tab, then return to **Plan** and tap **Fill Blank Days**.

## Development

```bash
# Run Python unit tests
python3 -m unittest discover -s tests -t . -v

# Build frontend panel bundle
cd frontend
npm install
npm run typecheck
npm run build
```

## License

MIT
