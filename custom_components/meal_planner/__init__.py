"""The Meal Planner integration."""

from __future__ import annotations

from datetime import date
import logging
from pathlib import Path

import voluptuous as vol

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall

from .const import (
    DOMAIN,
    FRONTEND_BUNDLE,
    PANEL_ICON,
    PANEL_TITLE,
    PANEL_URL,
    STATIC_URL_PATH,
    VERSION,
)
from .coordinator import MealPlannerCoordinator
from .websocket import async_register_websocket_commands

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = [Platform.SENSOR]


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up static assets and WebSocket commands for Meal Planner."""
    hass.data.setdefault(DOMAIN, {})
    async_register_websocket_commands(hass)

    frontend_dir = Path(__file__).parent / "frontend"
    if frontend_dir.is_dir():
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(
                    STATIC_URL_PATH,
                    str(frontend_dir),
                    cache_headers=False,
                )
            ]
        )
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Meal Planner from a config entry."""
    hass.data.setdefault(DOMAIN, {})

    coordinator = MealPlannerCoordinator(hass, entry)
    await coordinator.async_initialize()
    hass.data[DOMAIN]["coordinator"] = coordinator

    entry.async_on_unload(entry.add_update_listener(_async_update_listener))

    await _async_register_panel(hass)
    _async_register_services(hass, coordinator)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def _async_update_listener(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Reload reminder schedule and holiday cache when options change."""
    coordinator: MealPlannerCoordinator | None = hass.data.get(DOMAIN, {}).get(
        "coordinator"
    )
    if coordinator:
        await coordinator.async_refresh_holidays()
        coordinator.reminder.start()
        coordinator._notify_listeners()


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a Meal Planner config entry."""
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok:
        coordinator: MealPlannerCoordinator | None = hass.data.get(DOMAIN, {}).pop(
            "coordinator", None
        )
        if coordinator:
            coordinator.async_shutdown()

        if PANEL_URL in hass.data.get("frontend_panels", {}):
            frontend.async_remove_panel(hass, PANEL_URL)

        for svc in (
            "generate_plan",
            "set_meal",
            "log_actual",
            "sync_calendar",
            "import_from_calendar",
            "send_review_reminder",
        ):
            if hass.services.has_service(DOMAIN, svc):
                hass.services.async_remove(DOMAIN, svc)
    return unload_ok


async def _async_register_panel(hass: HomeAssistant) -> None:
    """Register the Meal Planner sidebar panel for all HA users."""
    if PANEL_URL in hass.data.get("frontend_panels", {}):
        frontend.async_remove_panel(hass, PANEL_URL)

    await panel_custom.async_register_panel(
        hass,
        webcomponent_name="meal-planner-panel",
        frontend_url_path=PANEL_URL,
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        module_url=f"{STATIC_URL_PATH}/{FRONTEND_BUNDLE}?v={VERSION}",
        embed_iframe=False,
        require_admin=False,
    )


def _async_register_services(
    hass: HomeAssistant, coordinator: MealPlannerCoordinator
) -> None:
    """Register Home Assistant services for automations and scripts."""

    async def handle_generate_plan(call: ServiceCall) -> None:
        start_raw = call.data.get("start_date")
        start = date.fromisoformat(start_raw) if start_raw else None
        await coordinator.async_generate_plan(
            start_date=start,
            days=call.data.get("days"),
            overwrite_unlocked=call.data.get("overwrite_unlocked", True),
        )

    async def handle_set_meal(call: ServiceCall) -> None:
        await coordinator.async_set_meal(
            call.data["date"],
            dish_id=call.data.get("dish_id"),
            custom_text=call.data.get("custom_text"),
            locked=call.data.get("locked"),
            clear=call.data.get("clear", False),
        )

    async def handle_log_actual(call: ServiceCall) -> None:
        await coordinator.async_log_actual(
            call.data["date"],
            status=call.data.get("status", "eaten"),
            actual_dish_id=call.data.get("actual_dish_id"),
            actual_custom_text=call.data.get("actual_custom_text"),
            bump_planned_to_next_day=call.data.get("bump_planned_to_next_day", False),
        )

    async def handle_sync_calendar(call: ServiceCall) -> None:
        await coordinator.async_sync_calendar()

    async def handle_import_calendar(call: ServiceCall) -> None:
        await coordinator.async_import_from_calendar(
            call.data["source_calendar_entity"],
            days=call.data.get("days", 35),
            import_schedule=call.data.get("import_schedule", False),
        )

    async def handle_send_reminder(call: ServiceCall) -> None:
        await coordinator.reminder.async_send_reminder(is_snooze=False)

    hass.services.async_register(
        DOMAIN,
        "generate_plan",
        handle_generate_plan,
        schema=vol.Schema(
            {
                vol.Optional("start_date"): str,
                vol.Optional("days"): vol.All(int, vol.Range(min=1, max=35)),
                vol.Optional("overwrite_unlocked", default=True): bool,
            }
        ),
    )
    hass.services.async_register(
        DOMAIN,
        "set_meal",
        handle_set_meal,
        schema=vol.Schema(
            {
                vol.Required("date"): str,
                vol.Optional("dish_id"): str,
                vol.Optional("custom_text"): str,
                vol.Optional("locked"): bool,
                vol.Optional("clear", default=False): bool,
            }
        ),
    )
    hass.services.async_register(
        DOMAIN,
        "log_actual",
        handle_log_actual,
        schema=vol.Schema(
            {
                vol.Required("date"): str,
                vol.Optional("status", default="eaten"): vol.In(
                    ["eaten", "swapped", "skipped", "planned"]
                ),
                vol.Optional("actual_dish_id"): str,
                vol.Optional("actual_custom_text"): str,
                vol.Optional("bump_planned_to_next_day", default=False): bool,
            }
        ),
    )
    hass.services.async_register(DOMAIN, "sync_calendar", handle_sync_calendar)
    hass.services.async_register(
        DOMAIN,
        "import_from_calendar",
        handle_import_calendar,
        schema=vol.Schema(
            {
                vol.Required("source_calendar_entity"): str,
                vol.Optional("days", default=35): vol.All(int, vol.Range(min=7, max=90)),
                vol.Optional("import_schedule", default=False): bool,
            }
        ),
    )
    hass.services.async_register(DOMAIN, "send_review_reminder", handle_send_reminder)
