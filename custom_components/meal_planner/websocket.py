"""WebSocket API for the Meal Planner frontend panel."""

from __future__ import annotations

from datetime import date
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN
from .coordinator import MealPlannerCoordinator


def _get_coordinator(hass: HomeAssistant) -> MealPlannerCoordinator | None:
    return hass.data.get(DOMAIN, {}).get("coordinator")


@callback
def async_register_websocket_commands(hass: HomeAssistant) -> None:
    """Register all Meal Planner WebSocket API commands."""
    websocket_api.async_register_command(hass, ws_get_state)
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_save_dish)
    websocket_api.async_register_command(hass, ws_toggle_dish)
    websocket_api.async_register_command(hass, ws_delete_dish)
    websocket_api.async_register_command(hass, ws_set_meal)
    websocket_api.async_register_command(hass, ws_swap_days)
    websocket_api.async_register_command(hass, ws_log_actual)
    websocket_api.async_register_command(hass, ws_generate_plan)
    websocket_api.async_register_command(hass, ws_suggest_swaps)
    websocket_api.async_register_command(hass, ws_save_rules)
    websocket_api.async_register_command(hass, ws_sync_calendar)
    websocket_api.async_register_command(hass, ws_import_calendar)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/get_state"})
@callback
def ws_get_state(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    connection.send_result(msg["id"], coord.build_snapshot())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def ws_subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return

    @callback
    def _push_update() -> None:
        connection.send_event(msg["id"], coord.build_snapshot())

    unsub = coord.async_add_listener(_push_update)
    connection.subscriptions[msg["id"]] = unsub
    connection.send_result(msg["id"], coord.build_snapshot())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save_dish",
        vol.Optional("dish_id"): vol.Any(str, None),
        vol.Required("name"): str,
        vol.Optional("proteins", default=[]): [str],
        vol.Optional("starches", default=[]): [str],
        vol.Optional("drinks", default=[]): [str],
        vol.Optional("category", default="home"): vol.In(["home", "takeaway"]),
        vol.Optional("allowed_days", default=[1, 2, 3, 4]): [int],
        vol.Optional("allow_bank_holidays", default=True): bool,
        vol.Optional("is_wildcard", default=False): bool,
        vol.Optional("seasons", default=["all"]): [str],
        vol.Optional("active", default=True): bool,
        vol.Optional("notes", default=""): str,
    }
)
@websocket_api.async_response
async def ws_save_dish(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    dish_data = {**msg, "id": msg.get("dish_id")}
    dish = await coord.async_save_dish(dish_data)
    connection.send_result(msg["id"], dish.to_dict())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/toggle_dish",
        vol.Required("dish_id"): str,
        vol.Required("active"): bool,
    }
)
@websocket_api.async_response
async def ws_toggle_dish(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    dish = await coord.async_toggle_dish(msg["dish_id"], msg["active"])
    if not dish:
        connection.send_error(msg["id"], "not_found", "Dish not found")
        return
    connection.send_result(msg["id"], dish.to_dict())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/delete_dish",
        vol.Required("dish_id"): str,
    }
)
@websocket_api.async_response
async def ws_delete_dish(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    deleted = await coord.async_delete_dish(msg["dish_id"])
    connection.send_result(msg["id"], {"deleted": deleted})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/set_meal",
        vol.Required("date"): str,
        vol.Optional("dish_id"): vol.Any(str, None),
        vol.Optional("custom_text"): vol.Any(str, None),
        vol.Optional("locked"): vol.Any(bool, None),
        vol.Optional("clear", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_set_meal(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    entry = await coord.async_set_meal(
        msg["date"],
        dish_id=msg.get("dish_id"),
        custom_text=msg.get("custom_text"),
        locked=msg.get("locked"),
        clear=msg.get("clear", False),
    )
    connection.send_result(msg["id"], entry.to_dict() if entry else None)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/swap_days",
        vol.Required("date_a"): str,
        vol.Required("date_b"): str,
    }
)
@websocket_api.async_response
async def ws_swap_days(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    await coord.async_swap_days(msg["date_a"], msg["date_b"])
    connection.send_result(msg["id"], {"swapped": [msg["date_a"], msg["date_b"]]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/log_actual",
        vol.Required("date"): str,
        vol.Optional("status", default="eaten"): vol.In(
            ["eaten", "swapped", "skipped", "planned"]
        ),
        vol.Optional("actual_dish_id"): vol.Any(str, None),
        vol.Optional("actual_custom_text"): vol.Any(str, None),
        vol.Optional("bump_planned_to_next_day", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_log_actual(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    entry = await coord.async_log_actual(
        msg["date"],
        status=msg["status"],
        actual_dish_id=msg.get("actual_dish_id"),
        actual_custom_text=msg.get("actual_custom_text"),
        bump_planned_to_next_day=msg.get("bump_planned_to_next_day", False),
    )
    connection.send_result(msg["id"], entry.to_dict())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/generate_plan",
        vol.Optional("start_date"): vol.Any(str, None),
        vol.Optional("days"): vol.Any(int, None),
        vol.Optional("overwrite_unlocked", default=True): bool,
    }
)
@websocket_api.async_response
async def ws_generate_plan(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    start = date.fromisoformat(msg["start_date"]) if msg.get("start_date") else None
    modified = await coord.async_generate_plan(
        start_date=start,
        days=msg.get("days"),
        overwrite_unlocked=msg.get("overwrite_unlocked", True),
    )
    connection.send_result(msg["id"], {"modified_dates": modified})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/suggest_swaps",
        vol.Required("date"): str,
        vol.Optional("include_other_slots", default=False): bool,
    }
)
@callback
def ws_suggest_swaps(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    suggestions = coord.get_swap_suggestions(
        msg["date"], include_other_slots=msg.get("include_other_slots", False)
    )
    connection.send_result(msg["id"], {"suggestions": suggestions})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save_rules",
        vol.Optional("day_rules"): list,
        vol.Optional("weekly_targets"): dict,
    }
)
@websocket_api.async_response
async def ws_save_rules(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    await coord.async_save_rules(
        day_rules=msg.get("day_rules"),
        weekly_targets=msg.get("weekly_targets"),
    )
    connection.send_result(msg["id"], {"saved": True})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/sync_calendar"})
@websocket_api.async_response
async def ws_sync_calendar(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    result = await coord.async_sync_calendar()
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/import_calendar",
        vol.Required("source_calendar_entity"): str,
        vol.Optional("days", default=35): int,
        vol.Optional("import_schedule", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_import_calendar(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    coord = _get_coordinator(hass)
    if not coord:
        connection.send_error(msg["id"], "not_ready", "Meal Planner is not loaded")
        return
    result = await coord.async_import_from_calendar(
        msg["source_calendar_entity"],
        days=msg.get("days", 35),
        import_schedule=msg.get("import_schedule", False),
    )
    connection.send_result(msg["id"], result)
