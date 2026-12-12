"""requirements.lock pins every runtime dependency (audit F-005).

Production jobs install only the lock (``pip install --require-hashes --no-deps``), so a
dependency added to ``pyproject.toml`` but not to the lock would be missing in production
while every test here passes with it installed. Regenerate the lock with the command in its
header (docs/runbook.md, "Python dependencies").
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

from packaging.requirements import Requirement
from packaging.utils import canonicalize_name

SCRAPER = Path(__file__).resolve().parents[2]
PIN = re.compile(r"^(?P<name>[A-Za-z0-9][A-Za-z0-9._-]*)==(?P<version>\S+) \\$")


def lock() -> dict[str, tuple[str, int]]:
    """Name → (version, number of hashes)."""
    pins: dict[str, tuple[str, int]] = {}
    current = None
    for line in (SCRAPER / "requirements.lock").read_text(encoding="utf-8").splitlines():
        match = PIN.match(line)
        if match:
            current = canonicalize_name(match["name"])
            pins[current] = (match["version"], 0)
        elif current and line.strip().startswith("--hash=sha256:"):
            version, hashes = pins[current]
            pins[current] = (version, hashes + 1)
    return pins


def direct() -> list[Requirement]:
    data = tomllib.loads((SCRAPER / "pyproject.toml").read_text(encoding="utf-8"))
    return [Requirement(r) for r in data["project"]["dependencies"]]


def test_every_runtime_dependency_is_pinned_within_its_range() -> None:
    pins = lock()
    for req in direct():
        name = canonicalize_name(req.name)
        assert name in pins, f"{req.name} is in pyproject.toml but not in requirements.lock"
        assert req.specifier.contains(pins[name][0]), (
            f"requirements.lock pins {req.name}=={pins[name][0]}, outside {req.specifier}"
        )
        assert not req.extras, f"{req.name}[{','.join(req.extras)}]: lock the extra's packages"


def test_every_pin_is_exact_and_hashed() -> None:
    pins = lock()
    assert len(pins) >= len(direct())
    for name, (_version, hashes) in pins.items():
        assert hashes > 0, f"{name} has no hash"


def test_the_production_jobs_install_only_the_lock() -> None:
    workflows = SCRAPER.parent / ".github" / "workflows"
    for name in ("scrape-full", "scrape-canary", "export", "healthcheck", "keepalive"):
        text = (workflows / f"{name}.yml").read_text(encoding="utf-8")
        assert "pip install --require-hashes --no-deps -r scraper/requirements.lock" in text
        assert "pip install ./scraper" not in text, name
        assert "--upgrade pip" not in text, name
