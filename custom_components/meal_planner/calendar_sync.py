"""Home Assistant CalendarEntity sync and legacy calendar importer."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, time, timedelta
import logging
from typing import Any

from homeassistant.components.calendar import (
    CalendarEntity,
    CalendarEntityFeature,
    CalendarEvent,
)
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import (
    CALENDAR_MARKER_PREFIX,
    CALENDAR_MARKER_SUFFIX,
    DEFAULT_EVENT_END_TIME,
    DEFAULT_EVENT_START_TIME,
)
from .models import Dish, PlanEntry, PlannerState, infer_dish_metadata

_LOGGER = logging.getLogger(__name__)


def _parse_hhmm(value: str, fallback: str) -> time:
    raw = value or fallback
    parts = raw.split(":")
    try:
        return time(int(parts[0]), int(parts[1]))
    except (ValueError, IndexError):
        fb = fallback.split(":")
        return time(int(fb[0]), int(fb[1]))


def _marker_for_date(iso_date: str) -> str:
    return f"{CALENDAR_MARKER_PREFIX}{iso_date}{CALENDAR_MARKER_SUFFIX}"


def _extract_marker_date(description: str | None) -> str | None:
    if not description:
        return None
    start = description.find(CALENDAR_MARKER_PREFIX)
    if start == -1:
        return None
    start += len(CALENDAR_MARKER_PREFIX)
    end = description.find(CALENDAR_MARKER_SUFFIX, start)
    if end == -1:
        return None
    return description[start:end].strip()


def _get_calendar_entity(hass: HomeAssistant, entity_id: str) -> CalendarEntity | None:
    """Resolve a CalendarEntity object from HA's entity component."""
    component = hass.data.get("calendar")
    if component is None:
        return None
    # EntityComponent exposes .get_entity(entity_id)
    if hasattr(component, "get_entity"):
        return component.get_entity(entity_id)
    return None


def _build_description(iso_date: str, entry: PlanEntry, dish: Dish | None) -> str:
    lines: list[str] = []
    if dish:
        tags: list[str] = []
        proteins = sorted(dish.effective_proteins())
        starches = sorted(dish.effective_starches())
        if proteins:
            tags.append(f"Protein: {', '.join(proteins)}")
        if starches:
            tags.append(f"Starch: {', '.join(starches)}")
        if dish.drinks:
            tags.append(f"Drink: {', '.join(dish.drinks)}")
        if tags:
            lines.append(" | ".join(tags))
        if dish.notes:
            lines.append(dish.notes)
    lines.append(_marker_for_date(iso_date))
    return "\n".join(lines)


async def async_sync_to_calendar(
    hass: HomeAssistant,
    state: PlannerState,
    calendar_entity_id: str,
    start_date: date,
    days: int,
    start_time_str: str = DEFAULT_EVENT_START_TIME,
    end_time_str: str = DEFAULT_EVENT_END_TIME,
) -> dict[str, int]:
    """Authoritatively sync Meal Planner entries to a target HA CalendarEntity.

    Only creates, updates, or deletes events tagged with `[meal-planner:YYYY-MM-DD]`
    or matching a stored `calendar_event_uid`.
    """
    counts = {"created": 0, "updated": 0, "deleted": 0, "unchanged": 0, "errors": 0}
    if not calendar_entity_id:
        return counts

    entity = _get_calendar_entity(hass, calendar_entity_id)
    if entity is None:
        _LOGGER.warning(
            "Target calendar entity %s not found; skipping sync", calendar_entity_id
        )
        counts["errors"] += 1
        return counts

    tz = dt_util.get_default_time_zone()
    start_t = _parse_hhmm(start_time_str, DEFAULT_EVENT_START_TIME)
    end_t = _parse_hhmm(end_time_str, DEFAULT_EVENT_END_TIME)

    window_start = datetime.combine(start_date, time(0, 0), tzinfo=tz)
    window_end = datetime.combine(
        start_date + timedelta(days=days), time(23, 59, 59), tzinfo=tz
    )

    try:
        existing_events: list[CalendarEvent] = await entity.async_get_events(
            hass, window_start, window_end
        )
    except Exception as err:  # noqa: BLE001
        _LOGGER.error("Failed reading events from %s: %s", calendar_entity_id, err)
        counts["errors"] += 1
        return counts

    # Index managed events by ISO date and by UID
    managed_by_date: dict[str, list[CalendarEvent]] = defaultdict(list)
    known_uids: dict[str, str] = {
        entry.calendar_event_uid: iso
        for iso, entry in state.entries.items()
        if entry.calendar_event_uid
    }

    for ev in existing_events:
        marker_date = _extract_marker_date(ev.description)
        if marker_date:
            managed_by_date[marker_date].append(ev)
        elif ev.uid and ev.uid in known_uids:
            managed_by_date[known_uids[ev.uid]].append(ev)

    features = entity.supported_features or 0
    can_create = bool(features & CalendarEntityFeature.CREATE_EVENT)
    can_update = bool(features & CalendarEntityFeature.UPDATE_EVENT)
    can_delete = bool(features & CalendarEntityFeature.DELETE_EVENT)

    for offset in range(days):
        day = start_date + timedelta(days=offset)
        iso = day.isoformat()
        entry = state.entries.get(iso)
        title = entry.display_title(state.dishes) if entry else None
        existing_for_day = managed_by_date.get(iso, [])

        # Delete extras if duplicates exist
        primary_ev = existing_for_day[0] if existing_for_day else None
        for dup in existing_for_day[1:]:
            if can_delete and dup.uid:
                try:
                    await entity.async_delete_event(uid=dup.uid)
                    counts["deleted"] += 1
                except Exception as err:  # noqa: BLE001
                    _LOGGER.warning("Failed deleting duplicate event %s: %s", dup.uid, err)
                    counts["errors"] += 1

        if not title:
            # No meal planned/eaten -> remove managed calendar event if present
            if primary_ev and primary_ev.uid and can_delete:
                try:
                    await entity.async_delete_event(uid=primary_ev.uid)
                    counts["deleted"] += 1
                except Exception as err:  # noqa: BLE001
                    _LOGGER.warning("Failed deleting event for %s: %s", iso, err)
                    counts["errors"] += 1
            if entry:
                entry.calendar_event_uid = None
            continue

        dtstart = datetime.combine(day, start_t, tzinfo=tz)
        dtend = datetime.combine(day, end_t, tzinfo=tz)
        if dtend <= dtstart:
            dtend = dtstart + timedelta(hours=1)

        dish_id = entry.effective_dish_id() if entry else None
        dish = state.dishes.get(dish_id) if dish_id else None
        description = _build_description(iso, entry, dish) if entry else _marker_for_date(iso)

        if primary_ev is not None:
            if entry and primary_ev.uid:
                entry.calendar_event_uid = primary_ev.uid
            ev_start = primary_ev.start_datetime_local
            ev_end = primary_ev.end_datetime_local
            if (
                primary_ev.summary == title
                and (primary_ev.description or "").strip() == description.strip()
                and ev_start == dtstart
                and ev_end == dtend
            ):
                counts["unchanged"] += 1
                continue

            if can_update and primary_ev.uid:
                try:
                    await entity.async_update_event(
                        uid=primary_ev.uid,
                        event={
                            "summary": title,
                            "description": description,
                            "dtstart": dtstart,
                            "dtend": dtend,
                        },
                    )
                    counts["updated"] += 1
                    continue
                except Exception as err:  # noqa: BLE001
                    _LOGGER.warning(
                        "Failed updating event %s on %s, falling back to recreate: %s",
                        primary_ev.uid,
                        calendar_entity_id,
                        err,
                    )

            if can_delete and primary_ev.uid:
                try:
                    await entity.async_delete_event(uid=primary_ev.uid)
                except Exception as err:  # noqa: BLE001
                    _LOGGER.warning("Failed deleting old event %s: %s", primary_ev.uid, err)
                    counts["errors"] += 1
                    continue

        if can_create:
            try:
                await entity.async_create_event(
                    summary=title,
                    description=description,
                    dtstart=dtstart,
                    dtend=dtend,
                )
                counts["created"] += 1
            except Exception as err:  # noqa: BLE001
                _LOGGER.error("Failed creating event for %s on %s: %s", iso, calendar_entity_id, err)
                counts["errors"] += 1
        else:
            _LOGGER.warning("Calendar %s does not support CREATE_EVENT", calendar_entity_id)
            counts["errors"] += 1

    state.last_calendar_sync = dt_util.now().isoformat()
    return counts


async def async_import_from_calendar(
    hass: HomeAssistant,
    state: PlannerState,
    source_calendar_entity_id: str,
    days: int = 35,
    *,
    import_schedule: bool = False,
) -> dict[str, Any]:
    """Import unique dishes (and optionally schedule entries) from an existing HA calendar."""
    now = dt_util.now()
    start_dt = now.replace(hour=0, minute=0, second=0, microsecond=0)
    end_dt = start_dt + timedelta(days=days)

    response = await hass.services.async_call(
        "calendar",
        "get_events",
        {
            "entity_id": source_calendar_entity_id,
            "start_date_time": start_dt.isoformat(),
            "end_date_time": end_dt.isoformat(),
        },
        blocking=True,
        return_response=True,
    )

    events = (response or {}).get(source_calendar_entity_id, {}).get("events", [])
    weekdays_by_name: dict[str, set[int]] = defaultdict(set)
    events_by_date: list[tuple[str, str]] = []

    for ev in events:
        raw_summary = (ev.get("summary") or "").strip()
        if not raw_summary:
            continue
        clean_name = " ".join(raw_summary.split())
        start_raw = ev.get("start")
        if not start_raw:
            continue
        try:
            iso_day = str(start_raw)[:10]
            d = date.fromisoformat(iso_day)
            weekdays_by_name[clean_name].add(d.weekday())
            events_by_date.append((iso_day, clean_name))
        except ValueError:
            continue

    existing_by_lower = {dish.name.lower(): dish for dish in state.dishes.values()}
    added_dishes = 0
    skipped_dishes = 0

    for clean_name, seen_weekdays in weekdays_by_name.items():
        if clean_name.lower() in existing_by_lower:
            skipped_dishes += 1
            continue
        dish = infer_dish_metadata(clean_name, seen_weekdays)
        state.dishes[dish.id] = dish
        existing_by_lower[clean_name.lower()] = dish
        added_dishes += 1

    # If a "Light Tea" dish was imported and Monday has no pin, pin it automatically
    light_dish = next(
        (d for d in state.dishes.values() if d.allowed_days == [0] and "light" in d.name.lower()),
        None,
    )
    if light_dish and 0 in state.day_rules and not state.day_rules[0].pinned_dish_id:
        state.day_rules[0].pinned_dish_id = light_dish.id

    imported_entries = 0
    if import_schedule:
        for iso_day, clean_name in events_by_date:
            dish = existing_by_lower.get(clean_name.lower())
            if not dish:
                continue
            if iso_day not in state.entries:
                state.entries[iso_day] = PlanEntry(
                    date=iso_day,
                    planned_dish_id=dish.id,
                    status="planned",
                )
                imported_entries += 1

    return {
        "events_scanned": len(events),
        "dishes_added": added_dishes,
        "dishes_existing": skipped_dishes,
        "entries_imported": imported_entries,
    }


async def async_get_holiday_map(
    hass: HomeAssistant,
    holiday_calendar_entity_id: str,
    start_date: date,
    days: int,
) -> dict[str, str]:
    """Fetch bank/public holidays from a Home Assistant calendar entity as {YYYY-MM-DD: summary}."""
    if not holiday_calendar_entity_id:
        return {}
    if hass.states.get(holiday_calendar_entity_id) is None:
        _LOGGER.debug(
            "Holiday calendar %s not yet available; skipping holiday fetch",
            holiday_calendar_entity_id,
        )
        return {}

    tz = dt_util.get_default_time_zone()
    start_dt = datetime.combine(start_date, time(0, 0), tzinfo=tz)
    end_dt = datetime.combine(
        start_date + timedelta(days=days), time(23, 59, 59), tzinfo=tz
    )
    try:
        response = await hass.services.async_call(
            "calendar",
            "get_events",
            {
                "entity_id": holiday_calendar_entity_id,
                "start_date_time": start_dt.isoformat(),
                "end_date_time": end_dt.isoformat(),
            },
            blocking=True,
            return_response=True,
        )
    except Exception as err:  # noqa: BLE001
        _LOGGER.warning(
            "Failed reading holidays from %s: %s", holiday_calendar_entity_id, err
        )
        return {}

    events = (response or {}).get(holiday_calendar_entity_id, {}).get("events", [])
    holidays: dict[str, str] = {}
    for ev in events:
        summary = (ev.get("summary") or "Bank Holiday").strip()
        start_raw = ev.get("start")
        end_raw = ev.get("end")
        if not start_raw:
            continue
        try:
            d_start = date.fromisoformat(str(start_raw)[:10])
            # All-day events have exclusive end date; timed events cover start day
            if end_raw and len(str(start_raw)) == 10 and len(str(end_raw)) == 10:
                d_end = date.fromisoformat(str(end_raw)[:10])
                cur = d_start
                while cur < d_end:
                    holidays[cur.isoformat()] = summary
                    cur += timedelta(days=1)
            else:
                holidays[d_start.isoformat()] = summary
        except ValueError:
            continue
    return holidays
