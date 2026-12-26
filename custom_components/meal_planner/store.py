"""Persistent storage wrapper backed by Home Assistant's .storage helper."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import STORAGE_KEY, STORAGE_VERSION
from .models import PlannerState


class MealPlannerStore:
    """Loads and saves PlannerState in Home Assistant .storage."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict] = Store(hass, STORAGE_VERSION, STORAGE_KEY)

    async def async_load(self) -> PlannerState:
        """Load persisted state, returning a fresh default state if none exists."""
        raw = await self._store.async_load()
        return PlannerState.from_dict(raw)

    async def async_save(self, state: PlannerState) -> None:
        """Persist state to .storage."""
        await self._store.async_save(state.to_dict())
