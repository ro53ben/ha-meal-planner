"""Constraint-based meal rotation and swap suggestion engine."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
import random
from typing import Iterable

from .models import Dish, PlanEntry, PlannerState


@dataclass(frozen=True)
class SwapSuggestion:
    """A ranked candidate dish for a specific date."""

    dish_id: str
    score: float
    warnings: list[str]
    days_since_last: int | None


def _parse_iso(date_str: str) -> date:
    return date.fromisoformat(date_str)


def _iso(d: date) -> str:
    return d.isoformat()


def _dish_for_date(state: PlannerState, target: date) -> Dish | None:
    entry = state.entries.get(_iso(target))
    if not entry:
        return None
    dish_id = entry.effective_dish_id()
    if not dish_id:
        return None
    return state.dishes.get(dish_id)


def _last_eaten_before(
    state: PlannerState, dish_id: str, before_date: date
) -> date | None:
    """Find the most recent date strictly before `before_date` where `dish_id` was planned/eaten."""
    latest: date | None = None
    for iso_str, entry in state.entries.items():
        if entry.effective_dish_id() != dish_id:
            continue
        d = _parse_iso(iso_str)
        if d < before_date and (latest is None or d > latest):
            latest = d
    return latest


def _week_bounds(target: date) -> tuple[date, date]:
    """Return Monday..Sunday bounds containing `target`."""
    monday = target - timedelta(days=target.weekday())
    return monday, monday + timedelta(days=6)


def _week_dishes(
    state: PlannerState, target: date, exclude_date: date | None = None
) -> list[Dish]:
    monday, sunday = _week_bounds(target)
    dishes: list[Dish] = []
    cur = monday
    while cur <= sunday:
        if cur != exclude_date:
            d = _dish_for_date(state, cur)
            if d is not None:
                dishes.append(d)
        cur += timedelta(days=1)
    return dishes


def check_candidate_warnings(
    state: PlannerState, target: date, dish: Dish
) -> list[str]:
    """Return human-readable constraint warnings if `dish` is placed on `target`."""
    warnings: list[str] = []
    prev_dish = _dish_for_date(state, target - timedelta(days=1))
    next_dish = _dish_for_date(state, target + timedelta(days=1))

    proteins = dish.effective_proteins()
    starches = dish.effective_starches()

    if prev_dish is not None:
        shared_p = sorted(proteins & prev_dish.effective_proteins())
        if shared_p:
            warnings.append(f"Back-to-back {', '.join(shared_p)} (with previous day)")
        shared_s = sorted(starches & prev_dish.effective_starches())
        if shared_s:
            warnings.append(f"Back-to-back {', '.join(shared_s)} (with previous day)")

    if next_dish is not None:
        shared_p = sorted(proteins & next_dish.effective_proteins())
        if shared_p:
            warnings.append(f"Back-to-back {', '.join(shared_p)} (with next day)")
        shared_s = sorted(starches & next_dish.effective_starches())
        if shared_s:
            warnings.append(f"Back-to-back {', '.join(shared_s)} (with next day)")

    # Per-protein minimum repeat interval (e.g. sausages: 7 days)
    for protein in sorted(proteins):
        gap = state.weekly_targets.protein_repeat_gaps.get(protein, 0)
        if gap <= 1:
            continue
        for delta in range(-(gap - 1), gap):
            if delta in (-1, 0, 1):
                # ±1 day already covered by back-to-back check above
                continue
            other_date = target + timedelta(days=delta)
            other_dish = _dish_for_date(state, other_date)
            if other_dish is not None and protein in other_dish.effective_proteins():
                warnings.append(
                    f"{protein} within {gap}d ({other_date.strftime('%a %d %b')})"
                )
                break

    return warnings


def check_entry_warnings(state: PlannerState, target: date) -> list[str]:
    """Return constraint warnings for the currently assigned dish on `target`."""
    dish = _dish_for_date(state, target)
    if dish is None:
        return []
    return check_candidate_warnings(state, target, dish)


def _score_candidate(
    state: PlannerState,
    target: date,
    dish: Dish,
    rng: random.Random | None = None,
) -> tuple[float, list[str], int | None]:
    """Compute suitability score (higher is better) and warnings for placing `dish` on `target`."""
    warnings = check_candidate_warnings(state, target, dish)
    score = 0.0

    # Heavy penalty for hard constraint violations so valid dishes always win when available
    score -= 1000.0 * len(warnings)

    # Recency / spacing bonus
    last_date = _last_eaten_before(state, dish.id, target)
    days_since: int | None = None
    if last_date is None:
        # Never had before -> high priority
        score += 60.0
    else:
        days_since = (target - last_date).days
        score += min(days_since, 45) * 1.5
        if days_since < state.weekly_targets.min_repeat_gap_days:
            score -= (state.weekly_targets.min_repeat_gap_days - days_since) * 15.0

    # Avoid duplicating a dish in the same Mon-Sun week
    week_dishes = _week_dishes(state, target, exclude_date=target)
    if any(d.id == dish.id for d in week_dishes):
        score -= 500.0

    # Soft weekly balance: encourage fish if week doesn't have enough yet
    fish_count = sum(1 for d in week_dishes if "fish" in d.effective_proteins())
    if (
        fish_count < state.weekly_targets.min_fish_per_week
        and "fish" in dish.effective_proteins()
    ):
        # Stronger nudge later in the week (Wed-Fri)
        score += 18.0 if target.weekday() >= 2 else 10.0

    # Soft weekly balance: limit wildcards per week
    wildcard_count = sum(1 for d in week_dishes if d.is_wildcard)
    if dish.is_wildcard:
        if wildcard_count >= state.weekly_targets.max_wildcards_per_week:
            score -= 250.0
        elif wildcard_count == 0 and target.weekday() in (1, 2, 3, 4):
            score += 6.0

    # Mild tie-breaking jitter when generating so rotations feel natural
    if rng is not None:
        score += rng.uniform(0.0, 4.0)

    return score, warnings, days_since


def _eligible_dishes_for_date(
    state: PlannerState,
    target: date,
    *,
    holiday_dates: set[str] | None = None,
    include_inactive: bool = False,
) -> list[Dish]:
    """Return home-cooked dishes allowed on `target` (honouring Bank Holidays)."""
    is_holiday = bool(holiday_dates and _iso(target) in holiday_dates)
    if is_holiday:
        pool = [
            d
            for d in state.dishes.values()
            if d.category == "home"
            and (include_inactive or d.active)
            and d.allow_bank_holidays
        ]
    else:
        weekday = target.weekday()
        pool = [
            d
            for d in state.dishes.values()
            if d.category == "home"
            and (include_inactive or d.active)
            and weekday in d.allowed_days
        ]
    if pool:
        return pool
    return [
        d
        for d in state.dishes.values()
        if d.category == "home" and (include_inactive or d.active)
    ]


def suggest_swaps(
    state: PlannerState,
    target: date,
    *,
    include_other_slots: bool = False,
    holiday_dates: set[str] | None = None,
    limit: int = 20,
) -> list[SwapSuggestion]:
    """Return ranked swap candidates for `target` (home-cooked dishes only)."""
    if include_other_slots:
        candidates = [
            d for d in state.dishes.values() if d.category == "home" and d.active
        ]
    else:
        candidates = _eligible_dishes_for_date(
            state, target, holiday_dates=holiday_dates
        )

    current = _dish_for_date(state, target)
    results: list[SwapSuggestion] = []
    for dish in candidates:
        if current and dish.id == current.id:
            continue
        score, warnings, days_since = _score_candidate(state, target, dish, rng=None)
        results.append(
            SwapSuggestion(
                dish_id=dish.id,
                score=round(score, 2),
                warnings=warnings,
                days_since_last=days_since,
            )
        )

    results.sort(key=lambda s: (-s.score, state.dishes[s.dish_id].name.lower()))
    if include_other_slots:
        return results
    return results[:limit]


def generate_plan(
    state: PlannerState,
    start_date: date,
    days: int,
    *,
    overwrite_unlocked: bool = True,
    holiday_dates: set[str] | None = None,
    seed: int | None = None,
) -> list[str]:
    """Populate `state.entries` for `days` starting at `start_date`.

    Returns the list of ISO date strings that were created or updated.
    """
    rng = random.Random(seed)
    modified: list[str] = []

    for offset in range(days):
        target = start_date + timedelta(days=offset)
        iso = _iso(target)
        existing = state.entries.get(iso)

        if existing is not None:
            if existing.locked:
                continue
            if existing.status in ("eaten", "swapped", "skipped"):
                continue
            if not overwrite_unlocked and (
                existing.planned_dish_id or existing.planned_custom_text
            ):
                continue

        is_holiday = bool(holiday_dates and iso in holiday_dates)
        rule = state.day_rules.get(target.weekday())
        chosen_id: str | None = None

        # On a Bank Holiday, skip normal weekday pins (e.g. Monday Light Tea)
        if not is_holiday and rule and rule.pinned_dish_id and rule.pinned_dish_id in state.dishes:
            pinned = state.dishes[rule.pinned_dish_id]
            if pinned.active:
                chosen_id = pinned.id

        if chosen_id is None:
            candidates = _eligible_dishes_for_date(
                state, target, holiday_dates=holiday_dates
            )
            if not candidates:
                continue

            # Score all candidates against current state (which includes previously filled days)
            scored = [
                (_score_candidate(state, target, dish, rng=rng)[0], dish.id)
                for dish in candidates
            ]
            scored.sort(key=lambda item: -item[0])
            chosen_id = scored[0][1]

        if existing is not None:
            existing.planned_dish_id = chosen_id
            existing.planned_custom_text = None
            existing.status = "planned"
        else:
            state.entries[iso] = PlanEntry(
                date=iso,
                planned_dish_id=chosen_id,
                status="planned",
            )
        modified.append(iso)

    return modified


def find_next_bump_date(
    state: PlannerState,
    from_date: date,
    dish_id: str | None,
    *,
    holiday_dates: set[str] | None = None,
    max_lookahead_days: int = 14,
) -> date:
    """Find the next suitable date after `from_date` to bump a displaced meal to.

    Honours the dish's `allowed_days` (and `allow_bank_holidays` on Bank Holidays),
    avoids overwriting a day pinned to a different dish, and prefers unlocked days.
    """
    dish = state.dishes.get(dish_id) if dish_id else None
    allowed = set(dish.allowed_days) if dish else set(range(7))

    fallback_allowed: date | None = None
    for offset in range(1, max_lookahead_days + 1):
        candidate = from_date + timedelta(days=offset)
        iso = _iso(candidate)
        wd = candidate.weekday()
        is_holiday = bool(holiday_dates and iso in holiday_dates)

        if is_holiday:
            if dish and not dish.allow_bank_holidays:
                continue
        else:
            if wd not in allowed:
                continue
            rule = state.day_rules.get(wd)
            if rule and rule.pinned_dish_id and rule.pinned_dish_id != dish_id:
                continue

        if fallback_allowed is None:
            fallback_allowed = candidate

        existing = state.entries.get(iso)
        if existing is None or (
            not existing.locked and existing.status not in ("eaten", "swapped")
        ):
            return candidate

    return fallback_allowed or (from_date + timedelta(days=1))


def compute_dish_stats(
    state: PlannerState, reference_date: date
) -> dict[str, dict[str, int | str | None]]:
    """Compute last-eaten date, days since, and total times eaten for every dish."""
    counts: dict[str, int] = {dish_id: 0 for dish_id in state.dishes}
    last_dates: dict[str, date | None] = {dish_id: None for dish_id in state.dishes}

    for iso_str, entry in state.entries.items():
        dish_id = entry.effective_dish_id()
        if not dish_id or dish_id not in state.dishes:
            continue
        d = _parse_iso(iso_str)
        if d > reference_date:
            continue
        counts[dish_id] += 1
        prev = last_dates[dish_id]
        if prev is None or d > prev:
            last_dates[dish_id] = d

    stats: dict[str, dict[str, int | str | None]] = {}
    for dish_id in state.dishes:
        ld = last_dates[dish_id]
        stats[dish_id] = {
            "times_eaten": counts[dish_id],
            "last_eaten": _iso(ld) if ld else None,
            "days_since": (reference_date - ld).days if ld else None,
        }
    return stats
