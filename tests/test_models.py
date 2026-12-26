"""Tests for Meal Planner models and calendar metadata inference."""

from __future__ import annotations

import unittest

from custom_components.meal_planner.models import (
    Dish,
    PlanEntry,
    PlannerState,
    infer_dish_metadata,
)


class TestModels(unittest.TestCase):
    """Verify serialization round-trips and dish metadata inference."""

    def test_state_round_trip(self) -> None:
        state = PlannerState()
        dish = Dish(
            id="d1",
            name="Steak & Chips",
            proteins=["beef"],
            starches=["chips"],
            slots=["weekend"],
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
        self.assertTrue(restored.entries["2026-12-26"].locked)

    def test_infer_dish_metadata_from_real_menu_examples(self) -> None:
        steak = infer_dish_metadata("Steak & Chips", {5})
        self.assertIn("beef", steak.proteins)
        self.assertIn("chips", steak.starches)
        self.assertIn("weekend", steak.slots)

        salmon = infer_dish_metadata("Salmon", {3})
        self.assertEqual(salmon.proteins, ["fish"])
        self.assertIn("midweek", salmon.slots)

        roast_beef = infer_dish_metadata("Beef", {6})
        self.assertEqual(roast_beef.proteins, ["beef"])
        self.assertEqual(roast_beef.slots, ["sunday_roast"])

        light = infer_dish_metadata("Light Tea", {0})
        self.assertEqual(light.slots, ["light"])

        wildcard = infer_dish_metadata("Random", {2, 3, 4})
        self.assertIn("wildcard", wildcard.slots)

        fish_chips = infer_dish_metadata("Fish (Fingers) & Chips", {2})
        self.assertIn("fish", fish_chips.proteins)
        self.assertIn("chips", fish_chips.starches)


if __name__ == "__main__":
    unittest.main()
