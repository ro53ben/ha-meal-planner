"""Tests for the Meal Planner constraint-based rotation engine."""

from __future__ import annotations

from datetime import date, timedelta
import unittest

from custom_components.meal_planner.models import Dish, PlanEntry, PlannerState
from custom_components.meal_planner.scheduler import (
    check_entry_warnings,
    compute_dish_stats,
    find_next_bump_date,
    generate_plan,
    suggest_swaps,
)


def _sample_state() -> PlannerState:
    state = PlannerState()
    dishes = [
        # Light Monday
        Dish("light", "Light Tea", ["none"], ["none"], [0]),
        # Sunday roasts
        Dish("roast_beef", "Beef", ["beef"], ["roast potatoes"], [6]),
        Dish("roast_chicken", "Chicken", ["chicken"], ["roast potatoes"], [6]),
        Dish("roast_pork", "Pork", ["pork"], ["roast potatoes"], [6]),
        Dish("roast_lamb", "Lamb", ["lamb"], ["roast potatoes"], [6]),
        # Midweek (Tue-Fri)
        Dish("nigella_chx", "Nigella Chicken", ["chicken"], ["roast potatoes"], [1, 2, 3, 4]),
        Dish("chx_pesto", "Chicken Pesto", ["chicken"], ["pasta"], [1, 2, 3, 4]),
        Dish("salmon", "Salmon", ["fish"], ["rice"], [1, 2, 3, 4]),
        Dish("fish_chips", "Fish & Chips", ["fish"], ["chips"], [1, 2, 3, 4]),
        Dish("pork_chips", "Pork Chop Chips", ["pork"], ["chips"], [1, 2, 3, 4]),
        Dish("gammon", "Gammon", ["pork"], ["roast potatoes"], [1, 2, 3, 4]),
        Dish("chilli", "Chilli", ["beef"], ["rice"], [1, 2, 3, 4]),
        Dish("curry", "Curry", ["chicken"], ["rice"], [1, 2, 3, 4]),
        Dish("sausages", "Sausages", ["pork"], ["mash"], [1, 2, 3, 4]),
        Dish("random", "Random", ["none"], ["none"], [1, 2, 3, 4], is_wildcard=True),
        # Weekend (Fri-Sat)
        Dish("steak_chips", "Steak & Chips", ["beef"], ["chips"], [4, 5]),
        Dish("lasagne", "Lasagne", ["beef"], ["pasta"], [4, 5]),
        Dish("ribs", "BBQ Ribs", ["pork"], ["chips"], [4, 5]),
        Dish("cookbook", "Cookbook", ["none"], ["none"], [5], is_wildcard=True),
    ]
    for d in dishes:
        state.dishes[d.id] = d
    state.day_rules[0].pinned_dish_id = "light"
    return state


class TestScheduler(unittest.TestCase):
    """Verify hard constraints, allowed days, locks, and swap suggestions."""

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
            self.assertIn(day.weekday(), dish.allowed_days)
            if day.weekday() == 0:
                self.assertEqual(dish.id, "light")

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

        self.assertEqual(state.entries[wed.isoformat()].planned_dish_id, "pork_chips")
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
        state.entries["2026-12-29"] = PlanEntry(
            date="2026-12-29", planned_dish_id="fish_chips", locked=True
        )
        suggestions = suggest_swaps(state, date(2026, 12, 30))
        self.assertTrue(len(suggestions) > 0)
        self.assertEqual(suggestions[0].warnings, [])
        by_id = {s.dish_id: s for s in suggestions}
        self.assertTrue(len(by_id["pork_chips"].warnings) > 0)
        self.assertTrue(len(by_id["salmon"].warnings) > 0)
        self.assertGreater(suggestions[0].score, by_id["pork_chips"].score)

    def test_takeaway_dishes_never_auto_scheduled(self) -> None:
        state = _sample_state()
        state.dishes["kfc"] = Dish(
            "kfc",
            "KFC",
            ["chicken"],
            ["chips"],
            [0, 1, 2, 3, 4, 5, 6],
            category="takeaway",
        )
        generate_plan(state, date(2026, 12, 28), days=28, seed=19)
        planned_ids = {e.planned_dish_id for e in state.entries.values()}
        self.assertNotIn("kfc", planned_ids)

        suggestions = suggest_swaps(state, date(2026, 12, 30), include_other_slots=True)
        self.assertNotIn("kfc", {s.dish_id for s in suggestions})

    def test_bump_honours_allowed_days_and_skips_sunday_and_pinned_monday(self) -> None:
        state = _sample_state()
        # Lasagne is allowed Fri-Sat [4, 5]; bumping from Sat Dec 26 should skip Sun Dec 27 & Mon Dec 28
        bumped = find_next_bump_date(state, date(2026, 12, 26), "lasagne")
        self.assertEqual(bumped, date(2027, 1, 1))  # Next Friday

        # Nigella Chicken is allowed Tue-Fri [1, 2, 3, 4]; bumping from Sat Dec 26 should skip Sun & Mon -> Tue Dec 29
        bumped_midweek = find_next_bump_date(state, date(2026, 12, 26), "nigella_chx")
        self.assertEqual(bumped_midweek, date(2026, 12, 29))  # Tuesday

    def test_bank_holiday_skips_monday_pin_and_uses_bank_holiday_dishes(self) -> None:
        state = _sample_state()
        state.dishes["light"].allow_bank_holidays = False
        # Mon Dec 28 is a UK Bank Holiday (Boxing Day substitute)
        holidays = {"2026-12-28"}
        generate_plan(state, date(2026, 12, 28), days=1, holiday_dates=holidays, seed=5)
        chosen = state.dishes[state.entries["2026-12-28"].planned_dish_id]
        self.assertNotEqual(chosen.id, "light")
        self.assertTrue(chosen.allow_bank_holidays)

        # Bumping a dish with allow_bank_holidays=True from Sat Dec 26 can land on Mon Dec 28 Bank Holiday
        bumped = find_next_bump_date(
            state, date(2026, 12, 26), "nigella_chx", holiday_dates=holidays
        )
        self.assertEqual(bumped, date(2026, 12, 28))

    def test_protein_repeat_gap_enforced_for_sausages(self) -> None:
        state = _sample_state()
        state.dishes["sausages"] = Dish("sausages", "Sausages", ["sausages"], ["mash"], [1, 2, 3, 4])
        state.dishes["sausage_pasta"] = Dish(
            "sausage_pasta", "Sausage Pasta", ["sausages"], ["pasta"], [1, 2, 3, 4]
        )
        state.weekly_targets.protein_repeat_gaps = {"sausages": 7}

        # Lock Sausages on Tue Dec 29
        state.entries["2026-12-29"] = PlanEntry(
            date="2026-12-29", planned_dish_id="sausages", locked=True
        )
        # 3 days later (Fri Jan 1) should trigger a sausages repeat-gap warning
        state.entries["2027-01-01"] = PlanEntry(
            date="2027-01-01", planned_dish_id="sausage_pasta", locked=True
        )
        warnings_fri = check_entry_warnings(state, date(2027, 1, 1))
        self.assertTrue(any("sausages within 7d" in w for w in warnings_fri))

        # 7 days later (Tue Jan 5) should have no warning
        del state.entries["2027-01-01"]
        state.entries["2027-01-05"] = PlanEntry(
            date="2027-01-05", planned_dish_id="sausage_pasta", locked=True
        )
        self.assertEqual(check_entry_warnings(state, date(2027, 1, 5)), [])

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
