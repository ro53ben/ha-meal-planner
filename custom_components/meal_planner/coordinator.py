"""Central coordinator managing Meal Planner state, sync, and live subscribers."""

from __future__ import annotations

from datetime import date, timedelta
import logging
from typing import Any, Callable

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .calendar_sync import (
    async_get_holiday_map,
    async_import_from_calendar,
    async_sync_to_calendar,
)
from .const import (
    CONF_CALENDAR_ENTITY,
    CONF_EVENT_END_TIME,
    CONF_EVENT_START_TIME,
    CONF_HOLIDAY_CALENDAR_ENTITY,
    CONF_HORIZON_DAYS,
    DEFAULT_EVENT_END_TIME,
    DEFAULT_EVENT_START_TIME,
    DEFAULT_HORIZON_DAYS,
)
from .models import DayRule, Dish, PlanEntry, PlannerState, WeeklyTargets, new_id
from .reminder import WeeklyReviewReminder
from .scheduler import (
    check_entry_warnings,
    compute_dish_stats,
    find_next_bump_date,
    generate_plan,
    suggest_swaps,
)
from .store import MealPlannerStore

_LOGGER = logging.getLogger(__name__)


class MealPlannerCoordinator:
    """Owns PlannerState, persists mutations, syncs calendar, and notifies UI/sensors."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.store = MealPlannerStore(hass)
        self.state = PlannerState()
        self.reminder = WeeklyReviewReminder(hass, self)
        self._listeners: list[Callable[[], None]] = []
        self._holidays: dict[str, str] = {}
        self._unsub_started: CALLBACK_TYPE | None = None

    @property
    def options(self) -> dict[str, Any]:
        """Merged config entry data + options."""
        return {**self.entry.data, **self.entry.options}

    async def async_initialize(self) -> None:
        """Load state from .storage and start reminder scheduler."""
        self.state = await self.store.async_load()
        if self.hass.is_running:
            await self.async_refresh_holidays()
        else:
            async def _on_ha_started(_event: Event) -> None:
                self._unsub_started = None
                await self.async_refresh_holidays()
                self._notify_listeners()

            self._unsub_started = self.hass.bus.async_listen_once(
                EVENT_HOMEASSISTANT_STARTED, _on_ha_started
            )
        self.reminder.start()

    async def async_refresh_holidays(self) -> dict[str, str]:
        """Refresh bank/public holidays from the configured holiday calendar entity."""
        holiday_cal = self.options.get(CONF_HOLIDAY_CALENDAR_ENTITY) or ""
        if not holiday_cal:
            self._holidays = {}
            return self._holidays
        today = dt_util.now().date()
        horizon = int(self.options.get(CONF_HORIZON_DAYS, DEFAULT_HORIZON_DAYS))
        self._holidays = await async_get_holiday_map(
            self.hass,
            holiday_cal,
            today - timedelta(days=7),
            horizon + 28,
        )
        return self._holidays

    def async_shutdown(self) -> None:
        """Stop timers and clear listeners."""
        if self._unsub_started is not None:
            self._unsub_started()
            self._unsub_started = None
        self.reminder.stop()
        self._listeners.clear()

    @callback
    def async_add_listener(self, listener: Callable[[], None]) -> CALLBACK_TYPE:
        """Register a callback invoked whenever state changes."""
        self._listeners.append(listener)

        @callback
        def _remove() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return _remove

    @callback
    def _notify_listeners(self) -> None:
        for listener in list(self._listeners):
            listener()

    async def _async_commit(self, *, sync_calendar: bool = False) -> None:
        await self.store.async_save(self.state)
        self._notify_listeners()
        if sync_calendar:
            await self.async_sync_calendar()

    def build_snapshot(self) -> dict[str, Any]:
        """Build a complete JSON-serializable snapshot for the frontend panel."""
        today = dt_util.now().date()
        horizon = int(self.options.get(CONF_HORIZON_DAYS, DEFAULT_HORIZON_DAYS))
        stats = compute_dish_stats(self.state, today)

        # Compute warnings for the visible window (past 7 days + horizon)
        warnings: dict[str, list[str]] = {}
        start = today - timedelta(days=7)
        for offset in range(horizon + 14):
            d = start + timedelta(days=offset)
            iso = d.isoformat()
            w = check_entry_warnings(self.state, d)
            if w:
                warnings[iso] = w

        return {
            "today": today.isoformat(),
            "horizon_days": horizon,
            "dishes": [
                {**dish.to_dict(), "stats": stats.get(dish.id, {})}
                for dish in sorted(
                    self.state.dishes.values(), key=lambda x: x.name.lower()
                )
            ],
            "day_rules": [
                self.state.day_rules[wd].to_dict() for wd in range(7)
            ],
            "weekly_targets": self.state.weekly_targets.to_dict(),
            "entries": {
                k: v.to_dict() for k, v in sorted(self.state.entries.items())
            },
            "warnings": warnings,
            "holidays": dict(self._holidays),
            "settings": {
                "calendar_entity": self.options.get(CONF_CALENDAR_ENTITY) or "",
                "holiday_calendar_entity": self.options.get(CONF_HOLIDAY_CALENDAR_ENTITY) or "",
                "event_start_time": self.options.get(
                    CONF_EVENT_START_TIME, DEFAULT_EVENT_START_TIME
                ),
                "event_end_time": self.options.get(
                    CONF_EVENT_END_TIME, DEFAULT_EVENT_END_TIME
                ),
                "last_calendar_sync": self.state.last_calendar_sync,
                "last_review_confirmed_week": self.state.last_review_confirmed_week,
            },
        }

    # --- Dish CRUD ---

    async def _async_replace_future_unlocked_for_dish(self, dish_id: str) -> bool:
        """Re-roll any future unlocked planned entries currently using `dish_id`."""
        today_iso = dt_util.now().date().isoformat()
        dates_to_replace = sorted(
            iso
            for iso, entry in self.state.entries.items()
            if iso >= today_iso
            and not entry.locked
            and entry.status == "planned"
            and entry.planned_dish_id == dish_id
        )
        if not dates_to_replace:
            return False
        await self.async_refresh_holidays()
        holiday_dates = set(self._holidays.keys())
        for iso in dates_to_replace:
            generate_plan(
                self.state,
                date.fromisoformat(iso),
                1,
                overwrite_unlocked=True,
                holiday_dates=holiday_dates,
            )
        return True

    async def async_save_dish(self, data: dict[str, Any]) -> Dish:
        dish_id = data.get("id") or new_id()
        dish = Dish.from_dict({**data, "id": dish_id})
        self.state.dishes[dish.id] = dish
        replaced = False
        if not dish.active:
            replaced = await self._async_replace_future_unlocked_for_dish(dish.id)
        await self._async_commit(sync_calendar=replaced)
        return dish

    async def async_toggle_dish(self, dish_id: str, active: bool) -> Dish | None:
        dish = self.state.dishes.get(dish_id)
        if not dish:
            return None
        dish.active = active
        replaced = False
        if not active:
            replaced = await self._async_replace_future_unlocked_for_dish(dish_id)
        await self._async_commit(sync_calendar=replaced)
        return dish

    async def async_delete_dish(self, dish_id: str) -> bool:
        if dish_id not in self.state.dishes:
            return False
        del self.state.dishes[dish_id]
        # Clear any pins referencing this dish
        for rule in self.state.day_rules.values():
            if rule.pinned_dish_id == dish_id:
                rule.pinned_dish_id = None
        await self._async_commit(sync_calendar=False)
        return True

    # --- Rules ---

    async def async_save_rules(
        self,
        day_rules: list[dict[str, Any]] | None = None,
        weekly_targets: dict[str, Any] | None = None,
    ) -> None:
        if day_rules is not None:
            for item in day_rules:
                rule = DayRule.from_dict(item)
                if 0 <= rule.weekday <= 6:
                    self.state.day_rules[rule.weekday] = rule
        if weekly_targets is not None:
            self.state.weekly_targets = WeeklyTargets.from_dict(weekly_targets)
        await self._async_commit(sync_calendar=False)

    # --- Plan mutations ---

    async def async_generate_plan(
        self,
        start_date: date | None = None,
        days: int | None = None,
        *,
        overwrite_unlocked: bool = True,
    ) -> list[str]:
        await self.async_refresh_holidays()
        start = start_date or dt_util.now().date()
        span = days or int(self.options.get(CONF_HORIZON_DAYS, DEFAULT_HORIZON_DAYS))
        modified = generate_plan(
            self.state,
            start,
            span,
            overwrite_unlocked=overwrite_unlocked,
            holiday_dates=set(self._holidays.keys()),
        )
        await self._async_commit(sync_calendar=bool(modified))
        return modified

    async def async_ensure_horizon_planned(self) -> list[str]:
        """Fill any unplanned days in the configured horizon without touching existing ones."""
        return await self.async_generate_plan(overwrite_unlocked=False)

    async def async_set_meal(
        self,
        iso_date: str,
        *,
        dish_id: str | None = None,
        custom_text: str | None = None,
        locked: bool | None = None,
        clear: bool = False,
    ) -> PlanEntry | None:
        if clear:
            entry = self.state.entries.get(iso_date)
            if entry:
                entry.planned_dish_id = None
                entry.planned_custom_text = None
                entry.actual_dish_id = None
                entry.actual_custom_text = None
                entry.status = "skipped"
                entry.locked = False
            await self._async_commit(sync_calendar=True)
            return entry

        entry = self.state.entries.get(iso_date) or PlanEntry(date=iso_date)
        if dish_id is not None:
            entry.planned_dish_id = dish_id or None
            entry.planned_custom_text = None
            entry.actual_dish_id = None
            entry.actual_custom_text = None
            entry.status = "planned"
        elif custom_text is not None:
            entry.planned_custom_text = custom_text.strip() or None
            entry.planned_dish_id = None
            entry.actual_dish_id = None
            entry.actual_custom_text = None
            entry.status = "planned"

        if locked is not None:
            entry.locked = locked
        else:
            entry.locked = True

        self.state.entries[iso_date] = entry
        await self._async_commit(sync_calendar=True)
        return entry

    async def async_swap_days(self, date_a: str, date_b: str) -> None:
        entry_a = self.state.entries.get(date_a) or PlanEntry(date=date_a)
        entry_b = self.state.entries.get(date_b) or PlanEntry(date=date_b)

        (
            entry_a.planned_dish_id,
            entry_b.planned_dish_id,
        ) = (
            entry_b.planned_dish_id,
            entry_a.planned_dish_id,
        )
        (
            entry_a.planned_custom_text,
            entry_b.planned_custom_text,
        ) = (
            entry_b.planned_custom_text,
            entry_a.planned_custom_text,
        )
        entry_a.locked = True
        entry_b.locked = True
        self.state.entries[date_a] = entry_a
        self.state.entries[date_b] = entry_b
        await self._async_commit(sync_calendar=True)

    async def async_log_actual(
        self,
        iso_date: str,
        *,
        status: str = "eaten",
        actual_dish_id: str | None = None,
        actual_custom_text: str | None = None,
        bump_planned_to_next_day: bool = False,
    ) -> PlanEntry:
        entry = self.state.entries.get(iso_date) or PlanEntry(date=iso_date)
        prev_planned_dish_id = entry.planned_dish_id
        prev_planned_custom = entry.planned_custom_text

        entry.status = status
        if status == "eaten" and not actual_dish_id and not actual_custom_text:
            # Preserve an already-logged actual meal if one exists; otherwise default to planned
            if not entry.actual_dish_id and not entry.actual_custom_text:
                entry.actual_dish_id = entry.planned_dish_id
                entry.actual_custom_text = entry.planned_custom_text
        else:
            entry.actual_dish_id = actual_dish_id or None
            entry.actual_custom_text = (actual_custom_text or "").strip() or None

        self.state.entries[iso_date] = entry

        if bump_planned_to_next_day and (prev_planned_dish_id or prev_planned_custom):
            await self.async_refresh_holidays()
            target_date = find_next_bump_date(
                self.state,
                date.fromisoformat(iso_date),
                prev_planned_dish_id,
                holiday_dates=set(self._holidays.keys()),
            )
            next_iso = target_date.isoformat()
            next_entry = self.state.entries.get(next_iso) or PlanEntry(date=next_iso)
            next_entry.planned_dish_id = prev_planned_dish_id
            next_entry.planned_custom_text = prev_planned_custom
            next_entry.status = "planned"
            next_entry.locked = True
            self.state.entries[next_iso] = next_entry

        await self._async_commit(sync_calendar=True)
        return entry

    async def async_mark_week_confirmed(self, week_iso: str) -> None:
        self.state.last_review_confirmed_week = week_iso
        await self._async_commit(sync_calendar=False)

    def get_swap_suggestions(
        self, iso_date: str, *, include_other_slots: bool = False
    ) -> list[dict[str, Any]]:
        target = date.fromisoformat(iso_date)
        suggestions = suggest_swaps(
            self.state,
            target,
            include_other_slots=include_other_slots,
            holiday_dates=set(self._holidays.keys()),
        )
        return [
            {
                "dish_id": s.dish_id,
                "name": self.state.dishes[s.dish_id].name,
                "proteins": self.state.dishes[s.dish_id].proteins,
                "starches": self.state.dishes[s.dish_id].starches,
                "score": s.score,
                "warnings": s.warnings,
                "days_since_last": s.days_since_last,
            }
            for s in suggestions
            if s.dish_id in self.state.dishes
        ]

    # --- Calendar Sync & Import ---

    async def async_sync_calendar(self) -> dict[str, int]:
        calendar_entity = self.options.get(CONF_CALENDAR_ENTITY)
        if not calendar_entity:
            return {"created": 0, "updated": 0, "deleted": 0, "unchanged": 0, "errors": 0}
        today = dt_util.now().date()
        horizon = int(self.options.get(CONF_HORIZON_DAYS, DEFAULT_HORIZON_DAYS))
        res = await async_sync_to_calendar(
            self.hass,
            self.state,
            calendar_entity,
            today,
            horizon,
            start_time_str=self.options.get(
                CONF_EVENT_START_TIME, DEFAULT_EVENT_START_TIME
            ),
            end_time_str=self.options.get(
                CONF_EVENT_END_TIME, DEFAULT_EVENT_END_TIME
            ),
        )
        await self.store.async_save(self.state)
        self._notify_listeners()
        return res

    async def async_import_from_calendar(
        self,
        source_calendar_entity_id: str,
        days: int = 35,
        *,
        import_schedule: bool = False,
    ) -> dict[str, Any]:
        result = await async_import_from_calendar(
            self.hass,
            self.state,
            source_calendar_entity_id,
            days=days,
            import_schedule=import_schedule,
        )
        await self._async_commit(sync_calendar=False)
        return result
