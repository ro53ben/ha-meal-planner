"""Config flow and options flow for Meal Planner."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_CALENDAR_ENTITY,
    CONF_EVENT_END_TIME,
    CONF_EVENT_START_TIME,
    CONF_HOLIDAY_CALENDAR_ENTITY,
    CONF_HORIZON_DAYS,
    CONF_REMINDER_DAY,
    CONF_REMINDER_ENABLED,
    CONF_REMINDER_NOTIFY_SERVICES,
    CONF_REMINDER_SNOOZE_MINUTES,
    CONF_REMINDER_TIME,
    DEFAULT_EVENT_END_TIME,
    DEFAULT_EVENT_START_TIME,
    DEFAULT_HORIZON_DAYS,
    DEFAULT_REMINDER_DAY,
    DEFAULT_REMINDER_ENABLED,
    DEFAULT_REMINDER_SNOOZE_MINUTES,
    DEFAULT_REMINDER_TIME,
    DOMAIN,
    WEEKDAY_NAMES,
)


def _normalize_hhmm(value: str | None, fallback: str) -> str:
    if not value:
        return fallback
    parts = str(value).split(":")
    if len(parts) >= 2:
        return f"{int(parts[0]):02d}:{int(parts[1]):02d}"
    return fallback


def _mobile_notify_options(hass) -> list[selector.SelectOptionDict]:
    """List available notify.* services for the reminder target selector."""
    notify_services = hass.services.async_services().get("notify", {})
    options: list[selector.SelectOptionDict] = []
    for svc_name in sorted(notify_services):
        if svc_name in ("persistent_notification", "send_message"):
            continue
        full = f"notify.{svc_name}"
        options.append(selector.SelectOptionDict(value=full, label=full))
    return options


def _build_schema(hass, defaults: dict[str, Any]) -> vol.Schema:
    notify_opts = _mobile_notify_options(hass)
    weekday_opts = [
        selector.SelectOptionDict(value=str(idx), label=name)
        for idx, name in enumerate(WEEKDAY_NAMES)
    ]

    cal_default = defaults.get(CONF_CALENDAR_ENTITY) or ""
    holiday_cal_default = defaults.get(CONF_HOLIDAY_CALENDAR_ENTITY) or ""
    notify_default = defaults.get(CONF_REMINDER_NOTIFY_SERVICES, [])
    if isinstance(notify_default, str):
        notify_default = [s.strip() for s in notify_default.split(",") if s.strip()]

    # Ensure any previously configured services still appear in options
    known_values = {o["value"] for o in notify_opts}
    for svc in notify_default:
        if svc not in known_values:
            notify_opts.append(selector.SelectOptionDict(value=svc, label=svc))

    schema_dict: dict[Any, Any] = {
        vol.Optional(
            CONF_CALENDAR_ENTITY,
            description={"suggested_value": cal_default},
        ): selector.EntitySelector(
            selector.EntitySelectorConfig(domain="calendar")
        ),
        vol.Optional(
            CONF_HOLIDAY_CALENDAR_ENTITY,
            description={"suggested_value": holiday_cal_default},
        ): selector.EntitySelector(
            selector.EntitySelectorConfig(domain="calendar")
        ),
        vol.Required(
            CONF_EVENT_START_TIME,
            default=f"{_normalize_hhmm(defaults.get(CONF_EVENT_START_TIME), DEFAULT_EVENT_START_TIME)}:00",
        ): selector.TimeSelector(),
        vol.Required(
            CONF_EVENT_END_TIME,
            default=f"{_normalize_hhmm(defaults.get(CONF_EVENT_END_TIME), DEFAULT_EVENT_END_TIME)}:00",
        ): selector.TimeSelector(),
        vol.Required(
            CONF_HORIZON_DAYS,
            default=int(defaults.get(CONF_HORIZON_DAYS, DEFAULT_HORIZON_DAYS)),
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=7,
                max=35,
                step=1,
                unit_of_measurement="days",
                mode=selector.NumberSelectorMode.SLIDER,
            )
        ),
        vol.Required(
            CONF_REMINDER_ENABLED,
            default=bool(defaults.get(CONF_REMINDER_ENABLED, DEFAULT_REMINDER_ENABLED)),
        ): selector.BooleanSelector(),
        vol.Required(
            CONF_REMINDER_DAY,
            default=str(defaults.get(CONF_REMINDER_DAY, DEFAULT_REMINDER_DAY)),
        ): selector.SelectSelector(
            selector.SelectSelectorConfig(
                options=weekday_opts,
                mode=selector.SelectSelectorMode.DROPDOWN,
            )
        ),
        vol.Required(
            CONF_REMINDER_TIME,
            default=f"{_normalize_hhmm(defaults.get(CONF_REMINDER_TIME), DEFAULT_REMINDER_TIME)}:00",
        ): selector.TimeSelector(),
        vol.Required(
            CONF_REMINDER_SNOOZE_MINUTES,
            default=int(
                defaults.get(
                    CONF_REMINDER_SNOOZE_MINUTES, DEFAULT_REMINDER_SNOOZE_MINUTES
                )
            ),
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=5,
                max=120,
                step=5,
                unit_of_measurement="min",
                mode=selector.NumberSelectorMode.BOX,
            )
        ),
        vol.Optional(
            CONF_REMINDER_NOTIFY_SERVICES,
            default=notify_default,
        ): selector.SelectSelector(
            selector.SelectSelectorConfig(
                options=notify_opts,
                multiple=True,
                custom_value=True,
                mode=selector.SelectSelectorMode.DROPDOWN,
            )
        ),
    }
    return vol.Schema(schema_dict)


def _clean_user_input(user_input: dict[str, Any]) -> dict[str, Any]:
    return {
        CONF_CALENDAR_ENTITY: user_input.get(CONF_CALENDAR_ENTITY) or "",
        CONF_HOLIDAY_CALENDAR_ENTITY: user_input.get(CONF_HOLIDAY_CALENDAR_ENTITY) or "",
        CONF_EVENT_START_TIME: _normalize_hhmm(
            user_input.get(CONF_EVENT_START_TIME), DEFAULT_EVENT_START_TIME
        ),
        CONF_EVENT_END_TIME: _normalize_hhmm(
            user_input.get(CONF_EVENT_END_TIME), DEFAULT_EVENT_END_TIME
        ),
        CONF_HORIZON_DAYS: int(user_input.get(CONF_HORIZON_DAYS, DEFAULT_HORIZON_DAYS)),
        CONF_REMINDER_ENABLED: bool(
            user_input.get(CONF_REMINDER_ENABLED, DEFAULT_REMINDER_ENABLED)
        ),
        CONF_REMINDER_DAY: int(user_input.get(CONF_REMINDER_DAY, DEFAULT_REMINDER_DAY)),
        CONF_REMINDER_TIME: _normalize_hhmm(
            user_input.get(CONF_REMINDER_TIME), DEFAULT_REMINDER_TIME
        ),
        CONF_REMINDER_SNOOZE_MINUTES: int(
            user_input.get(
                CONF_REMINDER_SNOOZE_MINUTES, DEFAULT_REMINDER_SNOOZE_MINUTES
            )
        ),
        CONF_REMINDER_NOTIFY_SERVICES: list(
            user_input.get(CONF_REMINDER_NOTIFY_SERVICES) or []
        ),
    }


class MealPlannerConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for Meal Planner."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()

        if user_input is not None:
            cleaned = _clean_user_input(user_input)
            return self.async_create_entry(title="Meal Planner", data=cleaned)

        return self.async_show_form(
            step_id="user",
            data_schema=_build_schema(self.hass, {}),
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return MealPlannerOptionsFlow(config_entry)


class MealPlannerOptionsFlow(OptionsFlow):
    """Handle options updates for Meal Planner."""

    def __init__(self, config_entry: ConfigEntry) -> None:
        self._config_entry = config_entry

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        if user_input is not None:
            cleaned = _clean_user_input(user_input)
            return self.async_create_entry(title="", data=cleaned)

        merged = {**self._config_entry.data, **self._config_entry.options}
        return self.async_show_form(
            step_id="init",
            data_schema=_build_schema(self.hass, merged),
        )
