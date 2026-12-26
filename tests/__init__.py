"""Test helpers allowing pure-Python modules to be tested without Home Assistant installed."""

from __future__ import annotations

import importlib.util
from pathlib import Path
import sys
import types

_PKG_DIR = Path(__file__).resolve().parent.parent / "custom_components" / "meal_planner"


def ensure_pure_package_loaded() -> None:
    """Register stub parent packages so pure modules import cleanly without HA."""
    if "custom_components" not in sys.modules:
        cc = types.ModuleType("custom_components")
        cc.__path__ = [str(_PKG_DIR.parent)]
        sys.modules["custom_components"] = cc

    if "custom_components.meal_planner" not in sys.modules:
        mp = types.ModuleType("custom_components.meal_planner")
        mp.__path__ = [str(_PKG_DIR)]
        sys.modules["custom_components.meal_planner"] = mp

    for mod_name in ("const", "models", "scheduler"):
        full_name = f"custom_components.meal_planner.{mod_name}"
        if full_name not in sys.modules:
            spec = importlib.util.spec_from_file_location(
                full_name, _PKG_DIR / f"{mod_name}.py"
            )
            assert spec and spec.loader
            mod = importlib.util.module_from_spec(spec)
            sys.modules[full_name] = mod
            spec.loader.exec_module(mod)


ensure_pure_package_loaded()
