"""cinema_update: the cinemas document written from cinemas.yml (optional fields)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from moviespk_scraper.core.config import CinemaConfig
from moviespk_scraper.pipeline.sync_cinemas import cinema_update

NOW = datetime(2026, 12, 20, 12, 0, tzinfo=UTC)

BASE: dict[str, Any] = {
    "id": "example-club-cinema",
    "chain": "example-club",
    "adapter": "cinepax",
    "branch": "1",
    "fetch_mode": "json",
    "base_url": "https://club.example",
    "name": "Example Club Cinema",
    "address": "Example Club, Lahore",
    "city": "lahore",
    "location": [74.35, 31.47],
    "enabled": False,
    "robots_policy": "respect",
    "evidence": {
        "checked_at": "2026-12-20",
        "robots_sha256": None,
        "terms_url": None,
        "terms_sha256": None,
        "endpoints": [{"path": "/", "allowed": True}],
    },
}


def update(**changes: Any) -> dict[str, Any]:
    doc: dict[str, Any] = cinema_update(CinemaConfig.model_validate(BASE | changes), NOW)._doc
    return doc


def test_access_note_is_written_when_set() -> None:
    doc = update(access_note="Members and their guests only")
    assert doc["$set"]["accessNote"] == "Members and their guests only"
    assert "accessNote" not in doc.get("$unset", {})


def test_a_public_cinema_has_no_access_note() -> None:
    """Omitted, never an empty string; a note removed from the YAML is removed from the DB."""
    doc = update()
    assert "accessNote" not in doc["$set"]
    assert doc["$unset"]["accessNote"] == ""
