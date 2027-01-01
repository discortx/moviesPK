"""scripts/refresh_pages.py: which hours are due, and that a failing page fails nothing."""

from __future__ import annotations

import http.client
import importlib.util
import json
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


def test_the_main_pages_every_time_and_every_list_page_at_midnight_pkt(pages: ModuleType) -> None:
    main = [
        "/lahore",
        "/karachi",
        "/islamabad",
        "/ur",
        "/ur/lahore",
        "/ur/karachi",
        "/ur/islamabad",
        "/sitemap.xml",
    ]
    for hour in (3, 7, 11, 15, 23):
        assert pages.pages_for(hour) == main
    assert pages.pages_for(8) == []

    night = pages.pages_for(19)
    assert night[: len(main)] == main
    assert len(night) == len(set(night))
    cities = json.loads(pages.CITIES_FILE.read_text(encoding="utf-8"))
    lists = ["/movies", "/coming-soon", "/cinemas", *(f"/{city['slug']}" for city in cities)]
    # "/" is asked for by the hourly health check.
    assert set(night) == {"/ur", "/sitemap.xml", *lists, *(f"/ur{page}" for page in lists)}


def test_asks_for_each_page_once_and_goes_on_after_a_failure(pages: ModuleType) -> None:
    asked: list[str] = []

    def get(url: str) -> str:
        asked.append(url)
        if url.endswith("/lahore"):
            raise http.client.IncompleteRead(b"")
        if url.endswith("/karachi"):
            raise URLError("down")
        return "200 STALE"

    lines = pages.refresh("https://site.test/", ["/lahore", "/karachi", "/islamabad"], get)
    assert next(lines) == "/lahore: failed (IncompleteRead)"
    assert asked == ["https://site.test/lahore"]  # each result is given before the next page
    assert list(lines) == [
        "/karachi: failed (URLError)",
        "/islamabad: 200 STALE",
    ]
    assert asked == [f"https://site.test/{p}" for p in ("lahore", "karachi", "islamabad")]


def test_a_due_hour_asks_the_site_for_its_pages(
    pages: ModuleType, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    calls: list[tuple[str, list[str]]] = []

    def refresh(site: str, asked: list[str]) -> list[str]:
        calls.append((site, asked))
        return ["done"]

    monkeypatch.setattr(pages, "refresh", refresh)
    assert pages.main(["--hour", "19", "--site", "https://site.test"]) == 0
    assert calls == [("https://site.test", pages.pages_for(19))]
    assert capsys.readouterr().out == "done\n"


def test_other_hours_ask_for_nothing(
    pages: ModuleType, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(pages, "refresh", lambda *_: pytest.fail("asked"))
    assert pages.main(["--hour", "8"]) == 0
    assert "not due" in capsys.readouterr().out
