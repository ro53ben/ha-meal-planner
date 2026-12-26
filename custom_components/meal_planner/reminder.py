"""Weekly menu review reminder with repeatable snooze via HA Companion App."""

from __future__ import annotations

from datetime import datetime, timedelta
import logging
from typing import TYPE_CHECKING, Callable

from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers.event import async_call_later, async_track_time_change
from homeassistant.util import dt as dt_util

from .const import (
    ACTION_APPROVE,
    ACTION_SNOOZE,
    CONF_REMINDER_DAY,
    CONF_REMINDER_ENABLED,
    CONF_REMINDER_NOTIFY_SERVICES,
    CONF_REMINDER_SNOOZE_MINUTES,
    CONF_REMINDER_TIME,
    DEFAULT_REMINDER_DAY,
    DEFAULT_REMINDER_ENABLED,
    DEFAULT_REMINDER_SNOOZE_MINUTES,
    DEFAULT_REMINDER_TIME,
    NOTIFICATION_TAG,
    PANEL_URL,
)

if TYPE_CHECKING:
    from .coordinator import MealPlannerCoordinator

_LOGGER = logging.getLogger(__name__)


class WeeklyReviewReminder:
    """Schedules the weekly review notification and handles Snooze / Looks Good actions."""

    def __init__(self, hass: HomeAssistant, coordinator: MealPlannerCoordinator) -> None:
        self.hass = hass
        self.coordinator = coordinator
        self._unsub_time: CALLBACK_TYPE | None = None
        self._unsub_bus: CALLBACK_TYPE | None = None
        self._unsub_snooze: CALLBACK_TYPE | None = None

    def start(self) -> None:
        """Start listening for reminder time and mobile app notification actions."""
        self.stop()
        opts = self.coordinator.options
        if not opts.get(CONF_REMINDER_ENABLED, DEFAULT_REMINDER_ENABLED):
            return

        time_str = str(opts.get(CONF_REMINDER_TIME, DEFAULT_REMINDER_TIME))
        hour, minute = self._parse_time(time_str)

        self._unsub_time = async_track_time_change(
            self.hass,
            self._handle_time_trigger,
            hour=hour,
            minute=minute,
            second=0,
        )
        self._unsub_bus = self.hass.bus.async_listen(
            "mobile_app_notification_action",
            self._handle_notification_action,
        )
        _LOGGER.debug(
            "Meal Planner reminder scheduled for weekday %s at %02d:%02d",
            opts.get(CONF_REMINDER_DAY, DEFAULT_REMINDER_DAY),
            hour,
            minute,
        )

    def stop(self) -> None:
        """Cancel all active reminder listeners and snooze timers."""
        for unsub_attr in ("_unsub_time", "_unsub_bus", "_unsub_snooze"):
            unsub: Callable[[], None] | None = getattr(self, unsub_attr)
            if unsub is not None:
                unsub()
                setattr(self, unsub_attr, None)

    @staticmethod
    def _parse_time(time_str: str) -> tuple[int, int]:
        parts = time_str.split(":")
        try:
            return int(parts[0]), int(parts[1])
        except (ValueError, IndexError):
            return 20, 0

    def _notify_targets(self) -> list[str]:
        raw = self.coordinator.options.get(CONF_REMINDER_NOTIFY_SERVICES, [])
        if isinstance(raw, str):
            return [s.strip() for s in raw.split(",") if s.strip()]
        return [str(s).strip() for s in raw if str(s).strip()]

    @callback
    def _handle_time_trigger(self, now: datetime) -> None:
        target_day = int(
            self.coordinator.options.get(CONF_REMINDER_DAY, DEFAULT_REMINDER_DAY)
        )
        if now.weekday() != target_day:
            return
        self.hass.async_create_task(self.async_send_reminder(is_snooze=False))

    @callback
    def _handle_notification_action(self, event: Event) -> None:
        action = event.data.get("action")
        if action == ACTION_SNOOZE:
            self.hass.async_create_task(self._async_handle_snooze())
        elif action == ACTION_APPROVE:
            self.hass.async_create_task(self._async_handle_approve())

    async def _async_handle_snooze(self) -> None:
        snooze_mins = int(
            self.coordinator.options.get(
                CONF_REMINDER_SNOOZE_MINUTES, DEFAULT_REMINDER_SNOOZE_MINUTES
            )
        )
        await self.async_clear_notifications()
        if self._unsub_snooze is not None:
            self._unsub_snooze()

        @callback
        def _fire_snooze(_now: datetime) -> None:
            self._unsub_snooze = None
            self.hass.async_create_task(self.async_send_reminder(is_snooze=True))

        self._unsub_snooze = async_call_later(
            self.hass, snooze_mins * 60, _fire_snooze
        )
        _LOGGER.info("Meal Planner review reminder snoozed for %d minutes", snooze_mins)

    async def _async_handle_approve(self) -> None:
        if self._unsub_snooze is not None:
            self._unsub_snooze()
            self._unsub_snooze = None
        await self.async_clear_notifications()
        next_mon = dt_util.now().date() + timedelta(
            days=(7 - dt_util.now().date().weekday()) % 7 or 7
        )
        await self.coordinator.async_mark_week_confirmed(next_mon.isoformat())

    async def async_send_reminder(self, *, is_snooze: bool = False) -> None:
        """Send actionable weekly review notification to all configured mobile devices."""
        targets = self._notify_targets()
        if not targets:
            _LOGGER.debug("No notify targets configured for Meal Planner reminder")
            return

        # Ensure next week has a draft plan ready to review
        today = dt_util.now().date()
        tomorrow = today + timedelta(days=1)
        await self.coordinator.async_ensure_horizon_planned()

        lines: list[str] = []
        for offset in range(7):
            d = tomorrow + timedelta(days=offset)
            entry = self.coordinator.state.entries.get(d.isoformat())
            title = entry.display_title(self.coordinator.state.dishes) if entry else "Unplanned"
            lines.append(f"{d.strftime('%a')}: {title or 'Unplanned'}")

        snooze_mins = int(
            self.coordinator.options.get(
                CONF_REMINDER_SNOOZE_MINUTES, DEFAULT_REMINDER_SNOOZE_MINUTES
            )
        )
        heading = "Menu Review (Snoozed)" if is_snooze else "Review Next Week's Menu"
        message = "\n".join(lines)

        payload = {
            "title": heading,
            "message": message,
            "data": {
                "tag": NOTIFICATION_TAG,
                "url": f"/{PANEL_URL}",
                "clickAction": f"/{PANEL_URL}",
                "actions": [
                    {
                        "action": "URI",
                        "title": "Review Menu",
                        "uri": f"/{PANEL_URL}",
                    },
                    {
                        "action": ACTION_SNOOZE,
                        "title": f"Snooze {snooze_mins}m",
                    },
                    {
                        "action": ACTION_APPROVE,
                        "title": "Looks Good",
                    },
                ],
            },
        }

        for svc in targets:
            domain, _, service_name = svc.partition(".")
            if not service_name:
                domain = "notify"
                service_name = svc
            try:
                await self.hass.services.async_call(
                    domain, service_name, payload, blocking=False
                )
            except Exception as err:  # noqa: BLE001
                _LOGGER.warning("Failed sending Meal Planner reminder to %s: %s", svc, err)

    async def async_clear_notifications(self) -> None:
        """Clear the review notification across all configured devices."""
        for svc in self._notify_targets():
            domain, _, service_name = svc.partition(".")
            if not service_name:
                domain = "notify"
                service_name = svc
            try:
                await self.hass.services.async_call(
                    domain,
                    service_name,
                    {"message": "clear_notification", "data": {"tag": NOTIFICATION_TAG}},
                    blocking=False,
                )
            except Exception as err:  # noqa: BLE001
                _LOGGER.debug("Failed clearing notification on %s: %s", svc, err)
