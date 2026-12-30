"""scripts/refresh_pages.py: which hours are due, and that a failing page fails nothing."""

from __future__ import annotations

import http.client
import importlib.util
from pathlib import Path
from types import ModuleType
from urllib.error import URLError

import pytest

SCRIPT = Path(__file__).resolve().parents[3] / "scripts" / "refresh_pages.py"


@pytest.fixture(scope="module")
def pages() -> ModuleType:
    spec = importlib.util.spec_from_file_location("refresh_pages", SCRIPT)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_every_fourth_hour_with_midnight_pkt(pages: ModuleType) -> None:
    assert [h for h in range(24) if pages.is_due(h)] == [3, 7, 11, 15, 19, 23]


def test_asks_for_each_page_once_and_goes_on_after_a_failure(pages: ModuleType) -> None:
    asked: list[str] = []

    def get(url: str) -> str:
        asked.append(url)
        if url.endswith("/lahore"):
            raise http.client.IncompleteRead(b"")
        if url.endswith("/karachi"):
            raise URLError("down")
        return "200 STALE"

    assert pages.refresh("https://site.test/", get) == [
        "/lahore: failed (IncompleteRead)",
        "/karachi: failed (URLError)",
        "/islamabad: 200 STALE",
    ]
    assert asked == [f"https://site.test{p}" for p in pages.PAGES]


def test_other_hours_ask_for_nothing(
    pages: ModuleType, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(pages, "refresh", lambda *_: pytest.fail("asked"))
    assert pages.main(["--hour", "8"]) == 0
    assert "not due" in capsys.readouterr().out
