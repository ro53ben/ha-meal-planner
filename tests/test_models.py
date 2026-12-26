"""Tests for Meal Planner models, migration, and calendar metadata inference."""

from __future__ import annotations

import unittest

from custom_components.meal_planner.models import (
    Dish,
    PlanEntry,
    PlannerState,
    infer_dish_metadata,
)


class TestModels(unittest.TestCase):
    """Verify serialization round-trips, v0.1 migration, and dish metadata inference."""

    def test_state_round_trip(self) -> None:
        state = PlannerState()
        dish = Dish(
            id="d1",
            name="Steak & Chips",
            proteins=["beef"],
            starches=["chips"],
            drinks=["Red Wine", "Beer"],
            allowed_days=[4, 5],
            active=True,
            notes="Medium rare",
        )
        state.dishes[dish.id] = dish
        state.entries["2026-12-26"] = PlanEntry(
            date="2026-12-26",
            planned_dish_id="d1",
            status="planned",
            locked=True,
        )

        restored = PlannerState.from_dict(state.to_dict())
        self.assertIn("d1", restored.dishes)
        self.assertEqual(restored.dishes["d1"].name, "Steak & Chips")
        self.assertEqual(restored.dishes["d1"].proteins, ["beef"])
        self.assertEqual(restored.dishes["d1"].starches, ["chips"])
        self.assertEqual(restored.dishes["d1"].drinks, ["Red Wine", "Beer"])
        self.assertEqual(restored.dishes["d1"].allowed_days, [4, 5])
        self.assertTrue(restored.entries["2026-12-26"].locked)

    def test_legacy_slots_migration_to_allowed_days(self) -> None:
        roast = Dish.from_dict({"id": "r1", "name": "Beef", "slots": ["sunday_roast"]})
        self.assertEqual(roast.allowed_days, [6])
        self.assertFalse(roast.is_wildcard)

        weekend = Dish.from_dict({"id": "w1", "name": "Lasagne", "slots": ["weekend"]})
        self.assertEqual(weekend.allowed_days, [4, 5])

        wc = Dish.from_dict({"id": "wc1", "name": "Random", "slots": ["wildcard", "midweek"]})
        self.assertEqual(wc.allowed_days, [1, 2, 3, 4])
        self.assertTrue(wc.is_wildcard)

    def test_infer_dish_metadata_from_real_menu_examples(self) -> None:
        steak = infer_dish_metadata("Steak & Chips", {5})
        self.assertIn("beef", steak.proteins)
        self.assertIn("chips", steak.starches)
        self.assertEqual(steak.allowed_days, [4, 5])

        salmon = infer_dish_metadata("Salmon", {3})
        self.assertEqual(salmon.proteins, ["fish"])
        self.assertEqual(salmon.allowed_days, [1, 2, 3, 4])

        roast_beef = infer_dish_metadata("Beef", {6})
        self.assertEqual(roast_beef.proteins, ["beef"])
        self.assertEqual(roast_beef.allowed_days, [6])

        light = infer_dish_metadata("Light Tea", {0})
        self.assertEqual(light.allowed_days, [0])

        wildcard = infer_dish_metadata("Random", {2, 3, 4})
        self.assertTrue(wildcard.is_wildcard)
        self.assertEqual(wildcard.allowed_days, [1, 2, 3, 4])

        fish_chips = infer_dish_metadata("Fish (Fingers) & Chips", {2})
        self.assertIn("fish", fish_chips.proteins)
        self.assertIn("chips", fish_chips.starches)


if __name__ == "__main__":
    unittest.main()
