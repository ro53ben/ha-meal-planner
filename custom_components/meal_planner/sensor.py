"""Sensor entities for Meal Planner (Tonight & Tomorrow)."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .coordinator import MealPlannerCoordinator


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up Meal Planner sensors from a config entry."""
    coordinator: MealPlannerCoordinator = hass.data[DOMAIN]["coordinator"]
    async_add_entities(
        [
            MealDaySensor(coordinator, day_offset=0, key="tonight", name="Tonight's Meal"),
            MealDaySensor(coordinator, day_offset=1, key="tomorrow", name="Tomorrow's Meal"),
        ]
    )


class MealDaySensor(SensorEntity):
    """Sensor exposing the planned/actual meal for today or tomorrow."""

    _attr_has_entity_name = True
    _attr_icon = "mdi:silverware-fork-knife"

    def __init__(
        self,
        coordinator: MealPlannerCoordinator,
        *,
        day_offset: int,
        key: str,
        name: str,
    ) -> None:
        self.coordinator = coordinator
        self._day_offset = day_offset
        self._attr_unique_id = f"{DOMAIN}_{key}"
        self._attr_name = name

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(
            self.coordinator.async_add_listener(self._handle_update)
        )
        # Refresh automatically at midnight when "tonight"/"tomorrow" rolls over
        self.async_on_remove(
            async_track_time_change(
                self.hass,
                self._handle_midnight,
                hour=0,
                minute=0,
                second=5,
            )
        )

    @callback
    def _handle_update(self) -> None:
        self.async_write_ha_state()

    @callback
    def _handle_midnight(self, _now) -> None:
        self.async_write_ha_state()

    @property
    def native_value(self) -> str:
        target = dt_util.now().date() + timedelta(days=self._day_offset)
        entry = self.coordinator.state.entries.get(target.isoformat())
        if not entry:
            return "Unplanned"
        title = entry.display_title(self.coordinator.state.dishes)
        return title or "Unplanned"

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        target = dt_util.now().date() + timedelta(days=self._day_offset)
        iso = target.isoformat()
        entry = self.coordinator.state.entries.get(iso)
        attrs: dict[str, Any] = {"date": iso}
        if entry:
            dish_id = entry.effective_dish_id()
            dish = self.coordinator.state.dishes.get(dish_id) if dish_id else None
            attrs["status"] = entry.status
            attrs["locked"] = entry.locked
            attrs["planned"] = entry.planned_title(self.coordinator.state.dishes)
            if dish:
                attrs["proteins"] = dish.proteins
                attrs["starches"] = dish.starches
                attrs["drinks"] = dish.drinks
                attrs["category"] = dish.category
                attrs["allowed_days"] = dish.allowed_days
        if self._day_offset == 0:
            # Include compact 7-day preview on tonight's sensor for easy dashboard use
            week: list[dict[str, str]] = []
            for i in range(7):
                d = target + timedelta(days=i)
                e = self.coordinator.state.entries.get(d.isoformat())
                t = e.display_title(self.coordinator.state.dishes) if e else None
                week.append(
                    {
                        "date": d.isoformat(),
                        "day": d.strftime("%a"),
                        "meal": t or "Unplanned",
                    }
                )
            attrs["week"] = week
        return attrs
