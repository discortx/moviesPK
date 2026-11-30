"""§18.1 image alerts (G2: every alert type fired in a test).

* ``[alert] images: upload``: poster uploads failing for a cinema in two consecutive full
  runs; closed by a run without that.
* ``[alert] images: upload-cap``: the 200-uploads-per-run cap (the trigger itself is
  tested in ``tests/unit/test_images.py::test_cap_reached_reports_once``).
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any, cast

import pytest
import respx

from moviespk_scraper.db.client import DB
from moviespk_scraper.runner import Services, report_image_failures, upload_cap_alert
from moviespk_scraper.services.alerts import Alert, GitHubAlerter
from moviespk_scraper.services.images import ImageStep

from ..unit.test_alerts import REPO, FakeGitHub

pytestmark = pytest.mark.integration

T0 = datetime(2026, 11, 30, 10, 7, tzinfo=UTC)
CINEMAS = ["cinepax-packages-mall", "universal-emporium-mall-lahore"]


class Recorder:
    def __init__(self) -> None:
        self.raised: list[Alert] = []
        self.resolved: list[tuple[str, tuple[str, ...]]] = []

    def raise_alert(self, alert: Alert, now: datetime) -> None:
        self.raised.append(alert)

    def resolve(self, cinema_id: str, now: datetime, types: tuple[str, ...] = ()) -> None:
        self.resolved.append((cinema_id, types))

    def post_digest(self, title: str, body: str) -> None: ...

    def close_digests(self, created_before: datetime) -> None: ...


def record(db: DB, cinema: str, hour: int, failed: int) -> None:
    db.scrape_runs.insert_one(
        {"job": "full", "cinemaId": cinema, "startedAt": T0 + timedelta(hours=hour),
         "status": "ok", "counts": {"imagesFailed": failed}}
    )  # fmt: skip


def services(db: DB, alerter: Any) -> Services:
    return Services(db=db, alerter=alerter, images=cast(ImageStep, object()))


def test_two_failing_runs_in_a_row_alert_then_a_clean_run_closes(db: DB) -> None:
    alerter = Recorder()
    record(db, CINEMAS[0], 0, 2)
    record(db, CINEMAS[1], 0, 0)
    report_image_failures(services(db, alerter), CINEMAS, T0)
    assert alerter.raised == [] and alerter.resolved == [("images", ("upload",))]  # one run

    record(db, CINEMAS[0], 1, 1)  # the second failing run in a row
    record(db, CINEMAS[1], 1, 0)
    report_image_failures(services(db, alerter), CINEMAS, T0)
    [alert] = alerter.raised
    assert alert.title == "[alert] images: upload"
    assert "cinepax-packages-mall (1, then 2 before)" in alert.summary
    assert alert.state == "upload:cinepax-packages-mall"

    record(db, CINEMAS[0], 2, 0)
    record(db, CINEMAS[1], 2, 0)
    report_image_failures(services(db, alerter), CINEMAS, T0)
    assert alerter.resolved[-1] == ("images", ("upload",)) and len(alerter.raised) == 1


def test_nothing_judged_without_the_image_step(db: DB) -> None:
    alerter = Recorder()
    record(db, CINEMAS[0], 0, 3)
    record(db, CINEMAS[0], 1, 3)
    report_image_failures(Services(db=db, alerter=alerter, images=None), CINEMAS, T0)
    assert alerter.raised == [] and alerter.resolved == []


def test_upload_cap_alert_becomes_one_issue() -> None:
    fake = FakeGitHub()
    with respx.mock(assert_all_called=False) as router:
        fake.install(router)
        for hour in (0, 1):  # two capped runs within 24 h: one issue, no repeat comment
            alerter = GitHubAlerter("token", REPO)
            alerter.raise_alert(upload_cap_alert(), T0 + timedelta(hours=hour))
            alerter.close()
    [issue] = fake.issues.values()
    assert issue["title"] == "[alert] images: upload-cap"
    assert issue["labels"] == ["alert", "alert:upload-cap"] and fake.comments[1] == []
