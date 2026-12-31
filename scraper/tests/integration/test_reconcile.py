"""P1-11 integration: reconcile and guards through the real ``full`` job (plan §8.4).

Each run replays a (possibly edited) copy of the Packages Mall fixture through
``run_cinema`` with a database, so fetch → validate → guards → upsert → reconcile all run.
"""

from __future__ import annotations

import json
import shutil
import time
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

from moviespk_scraper.core.config import load_config
from moviespk_scraper.core.http import ScraperHttpClient
from moviespk_scraper.core.offline import FixtureTransport, captured_at
from moviespk_scraper.db.client import DB, DbSettings, connect
from moviespk_scraper.pipeline.match import Matcher
from moviespk_scraper.runner import CinemaResult, Services, run_cinema

pytestmark = pytest.mark.integration

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "scraper" / "tests" / "fixtures" / "cinepax-packages-mall" / "2026-11-25"
CINEMA = "cinepax-packages-mall"
Mutate = Callable[[list[dict[str, Any]]], Any]
CUE = "cue-gulberg-lahore"
CUE_SOURCE = ROOT / "scraper" / "tests" / "fixtures" / CUE / "2026-12-20"
CUE_PAGE = "001-browsing-cinemas-details-1001.html"


@pytest.fixture
def db(mongo_uri: str, db_name: str) -> Iterator[DB]:
    client, database = connect(DbSettings(mongo_uri, db_name))
    yield database
    client.close()


@pytest.fixture
def run(db: DB, tmp_path: Path) -> Callable[..., CinemaResult]:
    counter = iter(range(1000))

    def _run(mutate: Mutate | None = None, alerter: Any = None) -> CinemaResult:
        fixture = tmp_path / f"run{next(counter)}"
        shutil.copytree(SOURCE, fixture)
        if mutate is not None:
            movies_file = next(fixture.glob("002-api-movies-*.json"))
            data = json.loads(movies_file.read_text(encoding="utf-8"))
            result = mutate(data)
            movies_file.write_text(json.dumps(data if result is None else result), encoding="utf-8")
        now = captured_at(fixture)
        assert now is not None
        with ScraperHttpClient(
            "t", transport=FixtureTransport(fixture), sleep=lambda _s: None
        ) as http:
            return run_cinema(
                http,
                "full",
                load_config().cinema(CINEMA),
                now=now,
                clock=time.monotonic,
                services=Services(matcher=Matcher(None), db=db, alerter=alerter),
            )

    return _run


@pytest.fixture
def run_cue(db: DB, tmp_path: Path) -> Callable[..., CinemaResult]:
    """Like ``run``, for CUE Gulberg: a cinema whose booking links name one session each.
    ``edit`` changes the HTML of its details page."""
    counter = iter(range(1000))

    def _run(edit: Callable[[str], str] | None = None) -> CinemaResult:
        fixture = tmp_path / f"cue{next(counter)}"
        shutil.copytree(CUE_SOURCE, fixture)
        if edit is not None:
            page = fixture / CUE_PAGE
            page.write_bytes(edit(page.read_bytes().decode("utf-8")).encode("utf-8"))
        now = captured_at(fixture)
        assert now is not None
        with ScraperHttpClient(
            "t", transport=FixtureTransport(fixture), sleep=lambda _s: None
        ) as http:
            return run_cinema(
                http,
                "full",
                load_config().cinema(CUE),
                now=now,
                clock=time.monotonic,
                services=Services(matcher=Matcher(None), db=db),
            )

    return _run


def first_session(data: list[dict[str, Any]]) -> dict[str, Any]:
    return next(iter(data[0]["screens"].values()))["sessions"][0]


def drop_first_session(data: list[dict[str, Any]]) -> None:
    next(iter(data[0]["screens"].values()))["sessions"].pop(0)


def the_dropped_show(db: DB) -> dict[str, Any]:
    data = json.loads(next(SOURCE.glob("002-api-movies-*.json")).read_text(encoding="utf-8"))
    local = datetime.fromisoformat(first_session(data)["showtime"])
    starts_at = (local - timedelta(hours=5)).replace(tzinfo=UTC)
    doc = db.showtimes.find_one({"cinemaId": CINEMA, "startsAt": starts_at, "hall": "Screen 4"})
    assert doc is not None
    return doc


def showtimes(db: DB) -> list[dict[str, Any]]:
    return list(db.showtimes.find({}).sort("_id", 1))


# --- acceptance --------------------------------------------------------------------------


def test_one_miss_keeps_active_two_misses_cancel_and_a_return_reactivates(
    db: DB, run: Callable[..., CinemaResult]
) -> None:
    assert run().status == "ok"
    assert the_dropped_show(db)["status"] == "active"

    assert run(drop_first_session).status == "ok"
    show = the_dropped_show(db)
    assert (show["status"], show["missCount"]) == ("active", 1)

    result = run(drop_first_session)
    show = the_dropped_show(db)
    assert (show["status"], show["missCount"]) == ("cancelled", 2)
    assert result.cancelled == 1

    run()  # listed again
    show = the_dropped_show(db)
    assert (show["status"], show["missCount"]) == ("active", 0)


def test_failed_run_changes_no_showtime(db: DB, run: Callable[..., CinemaResult]) -> None:
    run()
    before = showtimes(db)

    def mostly_invalid(data: list[dict[str, Any]]) -> None:
        # 09:00 PKT on the capture day: inside the adapter's window, but more than 2 h
        # before the capture (23:10 PKT), so validation rejects every show.
        for film in data:
            for screen in film["screens"].values():
                for s in screen["sessions"]:
                    s["calendarDate"] = "2026-11-25"
                    s["showtime"] = "2026-11-25T09:00:00"

    result = run(mostly_invalid)
    assert result.status == "failed" and "invalid" in (result.error or "")
    assert showtimes(db) == before


def test_zero_result_run_changes_no_showtime(db: DB, run: Callable[..., CinemaResult]) -> None:
    run()
    before = showtimes(db)
    result = run(lambda data: [])
    assert result.status == "failed" and "zero result" in (result.error or "")
    assert showtimes(db) == before


def test_median_guard_after_warm_up(db: DB, run: Callable[..., CinemaResult]) -> None:
    run()
    before = showtimes(db)
    started = datetime(2026, 11, 20, tzinfo=UTC)
    db.scrape_runs.insert_many(
        [
            {
                "cinemaId": CINEMA,
                "job": "full",
                "status": "ok",
                "startedAt": started + timedelta(hours=i),
                "counts": {"showtimes": 19},
            }
            for i in range(3)
        ]
    )

    def keep_one_film(data: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return data[:1]  # 6 shows < 50% of 19

    result = run(keep_one_film)
    assert result.status == "failed" and "median" in (result.error or "")
    assert showtimes(db) == before


def test_shows_that_started_do_not_trip_the_median_guard(
    db: DB, run: Callable[..., CinemaResult]
) -> None:
    """Late in the evening the earlier runs had more shows to come (median 19). The guard
    also compares with what the database still holds upcoming: while 19 are upcoming, one
    film's 6 shows are a loss; once the others are over, they are not."""
    for _ in range(3):
        assert run().status == "ok"
    assert run(lambda data: data[:1]).status == "failed"
    db.showtimes.update_many({"cinemaId": CINEMA}, {"$set": {"status": "cancelled"}})
    result = run(lambda data: data[:1])
    assert result.status == "ok", result.error


def test_nothing_listed_and_nothing_upcoming_is_ok_and_writes_nothing(
    db: DB, run: Callable[..., CinemaResult]
) -> None:
    """The night before a new week: today's shows are over, the next programme is not out."""
    assert run().status == "ok"
    db.showtimes.update_many({"cinemaId": CINEMA}, {"$set": {"status": "cancelled"}})
    before = showtimes(db)
    result = run(lambda data: [])
    assert result.status == "ok" and result.error is None
    assert showtimes(db) == before


def test_past_shows_are_left_to_the_ttl(db: DB, run: Callable[..., CinemaResult]) -> None:
    run()
    now = captured_at(SOURCE)
    assert now is not None
    past = {
        "_id": "f" * 40,
        "cinemaId": CINEMA,
        "startsAt": now - timedelta(hours=1),
        "status": "active",
        "missCount": 0,
        "expireAt": now + timedelta(days=6),
    }
    db.showtimes.insert_one(past)
    run()
    run()
    assert db.showtimes.find_one({"_id": past["_id"]}) == past


def test_shows_after_the_latest_seen_start_are_not_judged(
    db: DB, run: Callable[..., CinemaResult]
) -> None:
    run()
    latest = max(d["startsAt"] for d in db.showtimes.find({"cinemaId": CINEMA}))
    beyond = {
        "_id": "e" * 40,
        "cinemaId": CINEMA,
        "startsAt": latest + timedelta(days=2),
        "status": "active",
        "missCount": 0,
    }
    db.showtimes.insert_one(beyond)
    run()
    run()
    assert db.showtimes.find_one({"_id": beyond["_id"]}) == beyond


def test_other_cinemas_are_untouched(db: DB, run: Callable[..., CinemaResult]) -> None:
    now = captured_at(SOURCE)
    assert now is not None
    other = {
        "_id": "d" * 40,
        "cinemaId": "cinepax-ocean-mall",
        "startsAt": now + timedelta(hours=3),
        "status": "active",
        "missCount": 0,
    }
    db.showtimes.insert_one(other)
    run()
    run()
    assert db.showtimes.find_one({"_id": other["_id"]}) == other


# --- a session the cinema moved (its booking link names one session) ----------------------


def move_session(show: dict[str, Any], minutes: int) -> Callable[[str], str]:
    """Edit the CUE page: the session behind ``show`` starts ``minutes`` later."""
    session_id = show["bookingUrl"].rpartition("txtSessionId=")[2]
    local = show["startsAt"] + timedelta(hours=5)
    old = f'datetime="{local:%Y-%m-%dT%H:%M:%S}"'
    new = f'datetime="{local + timedelta(minutes=minutes):%Y-%m-%dT%H:%M:%S}"'

    def edit(html: str) -> str:
        assert html.count(f"txtSessionId={session_id}&") == 1
        head, mark, tail = html.partition(f"txtSessionId={session_id}&")
        before, found, after = tail.partition(old)
        assert found and "</a>" not in before  # the time of this very link
        return head + mark + before + new + after

    return edit


def cue_rows(db: DB, **query: Any) -> list[dict[str, Any]]:
    return list(db.showtimes.find({"cinemaId": CUE, **query}).sort("startsAt", 1))


def test_a_moved_session_replaces_its_old_time_in_the_same_run(
    db: DB, run_cue: Callable[..., CinemaResult]
) -> None:
    assert run_cue().status == "ok"
    before = cue_rows(db, status="active")
    show = before[len(before) // 2]
    edit = move_session(show, 45)

    result = run_cue(edit)
    assert (result.status, result.cancelled) == ("ok", 1)
    active = cue_rows(db, bookingUrl=show["bookingUrl"], status="active")
    assert [d["startsAt"] for d in active] == [show["startsAt"] + timedelta(minutes=45)]
    old = db.showtimes.find_one({"_id": show["_id"]})
    assert old is not None and old["status"] == "cancelled"
    assert len(cue_rows(db, status="active")) == len(before)

    assert run_cue(edit).cancelled == 0  # settled: nothing more changes
    assert len(cue_rows(db, status="active")) == len(before)

    run_cue()  # moved back: the first row returns and the second one goes
    active = cue_rows(db, bookingUrl=show["bookingUrl"], status="active")
    assert [d["_id"] for d in active] == [show["_id"]]


def test_the_last_show_moved_earlier_is_replaced_too(
    db: DB, run_cue: Callable[..., CinemaResult]
) -> None:
    """Its old start is then after the latest start seen, where misses are not counted."""
    run_cue()
    last = cue_rows(db, status="active")[-1]
    latest = [d for d in cue_rows(db, status="active") if d["startsAt"] == last["startsAt"]]
    assert len(latest) == 1
    assert run_cue(move_session(last, -5)).cancelled == 1
    active = cue_rows(db, bookingUrl=last["bookingUrl"], status="active")
    assert [d["startsAt"] for d in active] == [last["startsAt"] - timedelta(minutes=5)]


def test_rows_saved_without_hall_and_format_are_replaced_in_one_run(
    db: DB, run_cue: Callable[..., CinemaResult]
) -> None:
    """The first run that reads CUE's halls gives nearly every show a new id. The rows saved
    before it must not stay beside the new ones. (A show that has started is left to the TTL;
    the API no longer lists it.)"""
    now = captured_at(CUE_SOURCE)
    upcoming = {"status": "active", "startsAt": {"$gte": now}}
    run_cue()
    want = {d["_id"] for d in cue_rows(db, **upcoming)}
    old = [
        {k: v for k, v in d.items() if k != "hall"} | {"_id": f"{i:040x}", "format": "2D"}
        for i, d in enumerate(cue_rows(db))
    ]
    db.showtimes.delete_many({"cinemaId": CUE})
    db.showtimes.insert_many(old)
    assert run_cue().status == "ok"
    active = cue_rows(db, **upcoming)
    assert {d["_id"] for d in active} == want
    assert len({d["bookingUrl"] for d in active}) == len(active)


def test_a_cue_show_that_vanishes_still_needs_two_misses(
    db: DB, run_cue: Callable[..., CinemaResult]
) -> None:
    run_cue()
    rows = cue_rows(db, status="active")
    show = rows[len(rows) // 2]
    session_id = show["bookingUrl"].rpartition("txtSessionId=")[2]

    def drop(html: str) -> str:
        at = html.index(f"txtSessionId={session_id}&")
        start, end = html.rindex("<a ", 0, at), html.index("</a>", at) + len("</a>")
        return html[:start] + html[end:]

    assert run_cue(drop).cancelled == 0
    assert run_cue(drop).cancelled == 1
    gone = db.showtimes.find_one({"_id": show["_id"]})
    assert gone is not None and (gone["status"], gone["missCount"]) == ("cancelled", 2)


def test_shared_booking_links_never_cancel_a_show(db: DB, run: Callable[..., CinemaResult]) -> None:
    """Cinepax books per film: the dropped show's link is still on the film's other shows."""
    run()
    show = the_dropped_show(db)
    assert db.showtimes.count_documents({"bookingUrl": show["bookingUrl"]}) > 1
    assert run(drop_first_session).cancelled == 0
    assert the_dropped_show(db)["status"] == "active"


# --- P1-12: run health and alerts through the real job ------------------------------------


class RecordingAlerter:
    def __init__(self) -> None:
        self.raised: list[Any] = []
        self.resolved: list[str] = []

    def raise_alert(self, alert: Any, now: datetime) -> None:
        self.raised.append(alert)

    def resolve(self, cinema_id: str, now: datetime) -> None:
        self.resolved.append(cinema_id)


def test_runs_are_recorded_and_alerts_follow_the_status(
    db: DB, run: Callable[..., CinemaResult]
) -> None:
    from moviespk_scraper.pipeline.sync_cinemas import sync_cinemas

    sync_cinemas(db, load_config().cinemas, datetime.now(UTC))
    alerts = RecordingAlerter()

    assert run(alerter=alerts).status == "ok"
    ok_run = db.scrape_runs.find_one({"status": "ok"})
    assert ok_run is not None and ok_run["counts"]["showtimes"] == 19
    health = db.cinemas.find_one({"_id": CINEMA})
    assert health is not None and health["health"]["status"] == "ok"
    assert health["lastScrapedAt"] == health["health"]["lastSuccessAt"]
    assert alerts.resolved == [CINEMA] and alerts.raised == []

    assert run(lambda data: [], alerter=alerts).status == "failed"
    failed_run = db.scrape_runs.find_one({"status": "failed"})
    assert failed_run is not None and failed_run["errors"][0]["type"] == "ZeroResult"
    assert len(alerts.raised) == 1
    raised = alerts.raised[0]
    assert (raised.title, raised.state) == (f"[alert] {CINEMA}: failed", "failed:ZeroResult")
    assert raised.last_success is not None
    health = db.cinemas.find_one({"_id": CINEMA})
    assert health is not None and health["health"]["status"] == "failed"
    assert health["health"]["lastSuccessAt"] == ok_run["finishedAt"]


def test_a_run_that_lists_nothing_proves_nothing(db: DB, run: Callable[..., CinemaResult]) -> None:
    """Audit F-003: "nothing listed, nothing upcoming" is ok (the night before a new week), but
    it is not a success: it keeps the last success time (so the canary's stale alert sees the
    gap), stays out of the median history, closes no alert, and fails after 24 h."""
    from moviespk_scraper.db import repositories as repo
    from moviespk_scraper.pipeline.sync_cinemas import sync_cinemas

    sync_cinemas(db, load_config().cinemas, datetime.now(UTC))
    alerts = RecordingAlerter()
    for _ in range(3):
        assert run().status == "ok"
    listed = repo.last_success_at(db, CINEMA, "full")
    health = db.cinemas.find_one({"_id": CINEMA})
    assert health is not None and health["health"]["lastSuccessAt"] == listed
    db.showtimes.update_many({"cinemaId": CINEMA}, {"$set": {"status": "cancelled"}})
    alerts.resolved.clear()

    for _ in range(4):  # four empty runs once poisoned the median (4 of 7 → median 0)
        result = run(lambda data: [], alerter=alerts)
        assert result.status == "ok" and result.nothing_listed, result.error
    assert db.scrape_runs.count_documents({"status": "ok", "counts.showtimes": 0}) == 4
    assert repo.recent_ok_showtime_counts(db, CINEMA, 7) == [19, 19, 19]
    assert repo.last_success_at(db, CINEMA, "full") == listed
    health = db.cinemas.find_one({"_id": CINEMA})
    assert health is not None
    assert health["health"]["lastSuccessAt"] == listed and health["lastScrapedAt"] == listed
    assert alerts.resolved == []  # an open alert stays open

    # A day later the site still lists nothing: that is a broken site, not a changeover.
    # (The runs record wall-clock times; the job's "now" is the fixture's capture time.)
    captured = captured_at(SOURCE)
    assert captured is not None
    day_before = captured - timedelta(hours=25)
    db.scrape_runs.update_many(
        {"counts.showtimes": {"$gt": 0}}, {"$set": {"finishedAt": day_before}}
    )
    result = run(lambda data: [], alerter=alerts)
    assert result.status == "failed" and result.error_type == "ZeroResult"
    assert "last run that listed shows" in (result.error or "")
    assert len(alerts.raised) == 1


def test_median_guard_uses_recorded_runs(db: DB, run: Callable[..., CinemaResult]) -> None:
    for _ in range(3):  # warm-up: three ok runs of 19 shows
        assert run().status == "ok"
    result = run(lambda data: data[:1])
    assert result.status == "failed" and result.error_type == "MedianGuard"
