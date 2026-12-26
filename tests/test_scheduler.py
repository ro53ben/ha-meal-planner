"""Tests for the Meal Planner constraint-based rotation engine."""

from __future__ import annotations

from datetime import date, timedelta
import unittest

from custom_components.meal_planner.models import Dish, PlanEntry, PlannerState
from custom_components.meal_planner.scheduler import (
    check_entry_warnings,
    compute_dish_stats,
    generate_plan,
    suggest_swaps,
)


def _sample_state() -> PlannerState:
    state = PlannerState()
    dishes = [
        # Light Monday
        Dish("light", "Light Tea", ["none"], ["none"], ["light"]),
        # Sunday roasts
        Dish("roast_beef", "Beef", ["beef"], ["potatoes"], ["sunday_roast"]),
        Dish("roast_chicken", "Chicken", ["chicken"], ["potatoes"], ["sunday_roast"]),
        Dish("roast_pork", "Pork", ["pork"], ["potatoes"], ["sunday_roast"]),
        Dish("roast_lamb", "Lamb", ["lamb"], ["potatoes"], ["sunday_roast"]),
        # Midweek
        Dish("nigella_chx", "Nigella Chicken", ["chicken"], ["potatoes"], ["midweek"]),
        Dish("chx_pesto", "Chicken Pesto", ["chicken"], ["pasta"], ["midweek"]),
        Dish("salmon", "Salmon", ["fish"], ["rice"], ["midweek"]),
        Dish("fish_chips", "Fish & Chips", ["fish"], ["chips"], ["midweek"]),
        Dish("pork_chips", "Pork Chop Chips", ["pork"], ["chips"], ["midweek"]),
        Dish("gammon", "Gammon", ["pork"], ["potatoes"], ["midweek"]),
        Dish("chilli", "Chilli", ["beef"], ["rice"], ["midweek"]),
        Dish("curry", "Curry", ["chicken"], ["rice"], ["midweek"]),
        Dish("sausages", "Sausages", ["pork"], ["potatoes"], ["midweek"]),
        Dish("random", "Random", ["none"], ["none"], ["midweek", "wildcard"]),
        # Weekend
        Dish("steak_chips", "Steak & Chips", ["beef"], ["chips"], ["weekend"]),
        Dish("lasagne", "Lasagne", ["beef"], ["pasta"], ["weekend"]),
        Dish("ribs", "BBQ Ribs", ["pork"], ["chips"], ["weekend"]),
    ]
    for d in dishes:
        state.dishes[d.id] = d
    state.day_rules[0].pinned_dish_id = "light"
    return state


class TestScheduler(unittest.TestCase):
    """Verify hard constraints, soft spacing, locks, and swap suggestions."""

    def test_no_back_to_back_protein_or_starch_over_four_weeks(self) -> None:
        state = _sample_state()
        start = date(2026, 12, 28)  # Monday
        modified = generate_plan(state, start, days=28, seed=42)
        self.assertEqual(len(modified), 28)

        for offset in range(28):
            day = start + timedelta(days=offset)
            warnings = check_entry_warnings(state, day)
            self.assertEqual(
                warnings,
                [],
                f"Unexpected warning on {day.isoformat()}: {warnings}",
            )
            entry = state.entries[day.isoformat()]
            dish = state.dishes[entry.planned_dish_id]
            if day.weekday() == 0:
                self.assertEqual(dish.id, "light")
            elif day.weekday() == 6:
                self.assertIn("sunday_roast", dish.slots)
            elif day.weekday() == 5:
                self.assertIn("weekend", dish.slots)

    def test_locked_day_is_preserved_and_respected_bidirectionally(self) -> None:
        state = _sample_state()
        # Lock Wednesday to Pork Chop Chips (pork + chips)
        wed = date(2026, 12, 30)
        state.entries[wed.isoformat()] = PlanEntry(
            date=wed.isoformat(),
            planned_dish_id="pork_chips",
            status="planned",
            locked=True,
        )
        start = date(2026, 12, 28)
        generate_plan(state, start, days=7, seed=7)

        # Wednesday stayed locked
        self.assertEqual(state.entries[wed.isoformat()].planned_dish_id, "pork_chips")
        # Neither Tuesday nor Thursday should have pork or chips
        tue_dish = state.dishes[state.entries["2026-12-29"].planned_dish_id]
        thu_dish = state.dishes[state.entries["2026-12-31"].planned_dish_id]
        self.assertNotIn("pork", tue_dish.effective_proteins())
        self.assertNotIn("chips", tue_dish.effective_starches())
        self.assertNotIn("pork", thu_dish.effective_proteins())
        self.assertNotIn("chips", thu_dish.effective_starches())

    def test_inactive_dishes_are_excluded(self) -> None:
        state = _sample_state()
        state.dishes["nigella_chx"].active = False
        state.dishes["steak_chips"].active = False

        generate_plan(state, date(2026, 12, 28), days=21, seed=11)
        planned_ids = {e.planned_dish_id for e in state.entries.values()}
        self.assertNotIn("nigella_chx", planned_ids)
        self.assertNotIn("steak_chips", planned_ids)

    def test_suggest_swaps_ranks_valid_above_conflicting(self) -> None:
        state = _sample_state()
        # Tuesday = Fish & Chips (fish + chips)
        state.entries["2026-12-29"] = PlanEntry(
            date="2026-12-29", planned_dish_id="fish_chips", locked=True
        )
        suggestions = suggest_swaps(state, date(2026, 12, 30))
        self.assertTrue(len(suggestions) > 0)
        # Top suggestion must have zero warnings
        self.assertEqual(suggestions[0].warnings, [])
        # Pork Chop Chips (chips) and Salmon (fish) should carry warnings and rank below clean dishes
        by_id = {s.dish_id: s for s in suggestions}
        self.assertTrue(len(by_id["pork_chips"].warnings) > 0)
        self.assertTrue(len(by_id["salmon"].warnings) > 0)
        self.assertGreater(suggestions[0].score, by_id["pork_chips"].score)

    def test_compute_dish_stats_uses_actual_history(self) -> None:
        state = _sample_state()
        state.entries["2026-12-20"] = PlanEntry(
            date="2026-12-20",
            planned_dish_id="salmon",
            actual_dish_id="chilli",
            status="swapped",
        )
        stats = compute_dish_stats(state, date(2026, 12, 26))
        self.assertEqual(stats["chilli"]["times_eaten"], 1)
        self.assertEqual(stats["chilli"]["days_since"], 6)
        self.assertEqual(stats["salmon"]["times_eaten"], 0)
        self.assertIsNone(stats["salmon"]["last_eaten"])


if __name__ == "__main__":
    unittest.main()
