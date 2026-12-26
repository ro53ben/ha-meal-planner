"""Pure-Python data models for Meal Planner."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any
import uuid


def new_id() -> str:
    """Return a short unique identifier."""
    return uuid.uuid4().hex[:12]


def _migrate_slots_to_allowed_days(slots: list[str]) -> tuple[list[int], bool]:
    """Convert legacy slot names into (allowed_days, is_wildcard)."""
    days: set[int] = set()
    is_wildcard = False
    for sl in slots:
        s = str(sl).lower()
        if s == "light":
            days.add(0)
        elif s == "midweek":
            days.update((1, 2, 3, 4))
        elif s == "weekend":
            days.update((4, 5))
        elif s == "sunday_roast":
            days.add(6)
        elif s == "wildcard":
            is_wildcard = True
    if not days:
        days = {1, 2, 3, 4, 5} if is_wildcard else {0, 1, 2, 3, 4, 5, 6}
    return sorted(days), is_wildcard


@dataclass
class Dish:
    """A dish in the household meal library."""

    id: str
    name: str
    proteins: list[str] = field(default_factory=list)
    starches: list[str] = field(default_factory=list)
    allowed_days: list[int] = field(default_factory=lambda: [1, 2, 3, 4])
    allow_bank_holidays: bool = True
    is_wildcard: bool = False
    drinks: list[str] = field(default_factory=list)
    category: str = "home"  # home | takeaway
    seasons: list[str] = field(default_factory=lambda: ["all"])
    active: bool = True
    notes: str = ""

    def effective_proteins(self) -> set[str]:
        """Return non-empty protein tags excluding 'none'."""
        return {p.lower() for p in self.proteins if p and p.lower() != "none"}

    def effective_starches(self) -> set[str]:
        """Return non-empty starch tags excluding 'none'."""
        return {s.lower() for s in self.starches if s and s.lower() != "none"}

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "proteins": list(self.proteins),
            "starches": list(self.starches),
            "drinks": list(self.drinks),
            "category": self.category,
            "allowed_days": sorted({int(d) for d in self.allowed_days if 0 <= int(d) <= 6}),
            "allow_bank_holidays": self.allow_bank_holidays,
            "is_wildcard": self.is_wildcard,
            "seasons": list(self.seasons),
            "active": self.active,
            "notes": self.notes,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Dish:
        if "allowed_days" in data and data["allowed_days"] is not None:
            allowed_days = sorted(
                {int(d) for d in data["allowed_days"] if 0 <= int(d) <= 6}
            )
            is_wildcard = bool(data.get("is_wildcard", False))
        else:
            # Automatic migration from v0.1.x slot-based storage
            allowed_days, migrated_wc = _migrate_slots_to_allowed_days(
                data.get("slots", ["midweek"])
            )
            is_wildcard = bool(data.get("is_wildcard", migrated_wc))

        if not allowed_days:
            allowed_days = [0, 1, 2, 3, 4, 5, 6]

        raw_cat = str(data.get("category", "home")).lower()
        category = "takeaway" if raw_cat == "takeaway" else "home"

        if "allow_bank_holidays" in data and data["allow_bank_holidays"] is not None:
            allow_bh = bool(data["allow_bank_holidays"])
        else:
            # Monday-only dishes (e.g. Light Tea) default off for Bank Holidays; others default on
            allow_bh = allowed_days != [0]

        return cls(
            id=str(data.get("id") or new_id()),
            name=str(data["name"]).strip(),
            proteins=[str(x).lower() for x in data.get("proteins", []) if x],
            starches=[str(x).lower() for x in data.get("starches", []) if x],
            drinks=[str(x).strip() for x in data.get("drinks", []) if str(x).strip()],
            category=category,
            allowed_days=allowed_days,
            allow_bank_holidays=allow_bh,
            is_wildcard=is_wildcard,
            seasons=[str(x).lower() for x in data.get("seasons", ["all"]) if x] or ["all"],
            active=bool(data.get("active", True)),
            notes=str(data.get("notes", "")),
        )


@dataclass
class DayRule:
    """Scheduling rule for a day of the week (0=Monday .. 6=Sunday)."""

    weekday: int
    pinned_dish_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "weekday": self.weekday,
            "pinned_dish_id": self.pinned_dish_id,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> DayRule:
        return cls(
            weekday=int(data["weekday"]),
            pinned_dish_id=data.get("pinned_dish_id") or None,
        )


@dataclass
class WeeklyTargets:
    """Soft weekly balance targets and per-protein repeat gaps used by the rotation engine."""

    min_fish_per_week: int = 1
    max_wildcards_per_week: int = 1
    min_repeat_gap_days: int = 14
    protein_repeat_gaps: dict[str, int] = field(default_factory=lambda: {"sausages": 7})

    def to_dict(self) -> dict[str, Any]:
        return {
            "min_fish_per_week": self.min_fish_per_week,
            "max_wildcards_per_week": self.max_wildcards_per_week,
            "min_repeat_gap_days": self.min_repeat_gap_days,
            "protein_repeat_gaps": {
                str(k).lower(): int(v) for k, v in self.protein_repeat_gaps.items()
            },
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> WeeklyTargets:
        raw_gaps = data.get("protein_repeat_gaps")
        if isinstance(raw_gaps, dict):
            gaps = {str(k).lower(): max(0, int(v)) for k, v in raw_gaps.items()}
        else:
            gaps = {"sausages": 7}
        return cls(
            min_fish_per_week=int(data.get("min_fish_per_week", 1)),
            max_wildcards_per_week=int(data.get("max_wildcards_per_week", 1)),
            min_repeat_gap_days=int(data.get("min_repeat_gap_days", 14)),
            protein_repeat_gaps=gaps,
        )


@dataclass
class PlanEntry:
    """A planned and/or eaten meal for a single ISO date (YYYY-MM-DD)."""

    date: str
    planned_dish_id: str | None = None
    planned_custom_text: str | None = None
    actual_dish_id: str | None = None
    actual_custom_text: str | None = None
    status: str = "planned"  # planned | eaten | swapped | skipped
    locked: bool = False
    calendar_event_uid: str | None = None

    def effective_dish_id(self) -> str | None:
        """Return the dish ID that actually applies for rotation/history."""
        if self.status == "skipped":
            return None
        if self.actual_dish_id is not None:
            return self.actual_dish_id
        if self.actual_custom_text:
            return None
        return self.planned_dish_id

    def display_title(self, dishes: dict[str, Dish]) -> str | None:
        """Return the human-readable title for this day."""
        if self.status == "skipped":
            return self.actual_custom_text or None
        if self.actual_custom_text:
            return self.actual_custom_text
        if self.actual_dish_id and self.actual_dish_id in dishes:
            return dishes[self.actual_dish_id].name
        if self.planned_custom_text:
            return self.planned_custom_text
        if self.planned_dish_id and self.planned_dish_id in dishes:
            return dishes[self.planned_dish_id].name
        return None

    def planned_title(self, dishes: dict[str, Dish]) -> str | None:
        """Return the planned title (ignoring actual overrides)."""
        if self.planned_custom_text:
            return self.planned_custom_text
        if self.planned_dish_id and self.planned_dish_id in dishes:
            return dishes[self.planned_dish_id].name
        return None

    def to_dict(self) -> dict[str, Any]:
        return {
            "date": self.date,
            "planned_dish_id": self.planned_dish_id,
            "planned_custom_text": self.planned_custom_text,
            "actual_dish_id": self.actual_dish_id,
            "actual_custom_text": self.actual_custom_text,
            "status": self.status,
            "locked": self.locked,
            "calendar_event_uid": self.calendar_event_uid,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> PlanEntry:
        return cls(
            date=str(data["date"]),
            planned_dish_id=data.get("planned_dish_id") or None,
            planned_custom_text=data.get("planned_custom_text") or None,
            actual_dish_id=data.get("actual_dish_id") or None,
            actual_custom_text=data.get("actual_custom_text") or None,
            status=str(data.get("status", "planned")),
            locked=bool(data.get("locked", False)),
            calendar_event_uid=data.get("calendar_event_uid") or None,
        )


def default_day_rules() -> dict[int, DayRule]:
    """Return default weekday rules (no pins by default)."""
    return {wd: DayRule(weekday=wd) for wd in range(7)}


@dataclass
class PlannerState:
    """Complete persisted state of the Meal Planner."""

    dishes: dict[str, Dish] = field(default_factory=dict)
    day_rules: dict[int, DayRule] = field(default_factory=default_day_rules)
    weekly_targets: WeeklyTargets = field(default_factory=WeeklyTargets)
    entries: dict[str, PlanEntry] = field(default_factory=dict)
    last_calendar_sync: str | None = None
    last_review_confirmed_week: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "dishes": {k: v.to_dict() for k, v in self.dishes.items()},
            "day_rules": {str(k): v.to_dict() for k, v in self.day_rules.items()},
            "weekly_targets": self.weekly_targets.to_dict(),
            "entries": {k: v.to_dict() for k, v in self.entries.items()},
            "last_calendar_sync": self.last_calendar_sync,
            "last_review_confirmed_week": self.last_review_confirmed_week,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any] | None) -> PlannerState:
        if not data:
            return cls()
        dishes = {
            k: Dish.from_dict({**v, "id": k})
            for k, v in (data.get("dishes") or {}).items()
        }
        rules = default_day_rules()
        for k, v in (data.get("day_rules") or {}).items():
            wd = int(k)
            rules[wd] = DayRule.from_dict({**v, "weekday": wd})
        targets = WeeklyTargets.from_dict(data.get("weekly_targets") or {})
        entries = {
            k: PlanEntry.from_dict({**v, "date": k})
            for k, v in (data.get("entries") or {}).items()
        }
        return cls(
            dishes=dishes,
            day_rules=rules,
            weekly_targets=targets,
            entries=entries,
            last_calendar_sync=data.get("last_calendar_sync"),
            last_review_confirmed_week=data.get("last_review_confirmed_week"),
        )


def infer_dish_metadata(name: str, weekdays_seen: set[int] | None = None) -> Dish:
    """Create a Dish with smartly inferred protein, starch, and allowed_days from its title."""
    clean = " ".join(name.strip().split())
    lower = clean.lower()
    seen = weekdays_seen or set()

    proteins: list[str] = []
    if any(w in lower for w in ("chicken", "poultry")):
        proteins.append("chicken")
    if any(
        w in lower
        for w in (
            "beef",
            "steak",
            "spag bol",
            "bolognese",
            "lasagne",
            "cottage pie",
            "chilli",
            "meatball",
        )
    ):
        proteins.append("beef")
    if any(w in lower for w in ("pork", "gammon", "sausage", "rib", "bacon", "ham")):
        proteins.append("pork")
    if "lamb" in lower:
        proteins.append("lamb")
    if "duck" in lower:
        proteins.append("duck")
    if any(
        w in lower
        for w in ("fish", "salmon", "trout", "sea bass", "cod", "haddock", "prawn", "tuna")
    ):
        proteins.append("fish")
    if not proteins:
        proteins = ["none"]

    starches: list[str] = []
    if "chip" in lower:
        starches.append("chips")
    if "croquette" in lower:
        starches.append("croquettes")
    if any(w in lower for w in ("mash", "cottage pie")):
        starches.append("mash")
    if any(w in lower for w in ("roast", "potato", "jacket")):
        starches.append("roast potatoes")
    if any(w in lower for w in ("pasta", "spag", "lasagne", "pesto", "macaroni", "noodle")):
        starches.append("pasta")
    if any(w in lower for w in ("rice", "curry", "chilli", "risotto", "paella")):
        starches.append("rice")
    if "pie" in lower and "cottage pie" not in lower:
        starches.append("pastry")
    if any(w in lower for w in ("burger", "sandwich", "toast", "wrap", "pizza")):
        starches.append("bread")
    if not starches:
        starches = ["none"]

    is_wildcard = any(w in lower for w in ("random", "cookbook"))
    days: set[int] = set()
    if "light" in lower or seen == {0}:
        days = {0}
    elif seen == {6}:
        days = {6}
    elif seen == {5}:
        days = {4, 5}
    else:
        if 6 in seen:
            days.add(6)
        if 5 in seen:
            days.update((4, 5))
        if any(d in seen for d in (1, 2, 3, 4)) or not days:
            days.update((1, 2, 3, 4))

    return Dish(
        id=new_id(),
        name=clean,
        proteins=proteins,
        starches=starches,
        allowed_days=sorted(days),
        is_wildcard=is_wildcard,
        seasons=["all"],
        active=True,
    )
