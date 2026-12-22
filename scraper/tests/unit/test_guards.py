"""P1-11: the zero-result and median guards (plan §8.4)."""

from __future__ import annotations

from datetime import timedelta

import pytest

from moviespk_scraper.pipeline.reconcile import guard_reason


@pytest.mark.parametrize(
    ("count", "history", "fails"),
    [
        (0, [], True),  # zero result always fails
        (0, [19, 19, 19], True),
        (5, [], False),  # no history: warm-up
        (5, [19, 19], False),  # 2 ok runs: still warming up
        (9, [19, 19, 19], True),  # 9 < 9.5
        (10, [19, 19, 19], False),  # 10 >= 9.5
        (6, [20, 4, 30, 22, 18, 25, 19, 999, 999], True),  # median of the latest 7 = 20
        (12, [20, 4, 30, 22, 18, 25, 19, 999, 999], False),
    ],
)
def test_guard(count: int, history: list[int], fails: bool) -> None:
    assert (guard_reason(count, history) is not None) is fails


@pytest.mark.parametrize(
    ("count", "history", "upcoming", "fails"),
    [
        # Late evening: earlier runs had the whole day to come, the database agrees few shows
        # are left (CineGold, 2026-12-10: 3 found, median 8, 4 upcoming).
        (3, [8, 8, 9, 8, 7, 8, 8], 4, False),
        # The site still lists shows the scraper no longer finds: a real loss.
        (3, [8, 8, 9, 8, 7, 8, 8], 8, True),
        (2, [8, 8, 8], 4, False),  # exactly 50% of what is upcoming is not a loss
        # Nothing listed, nothing upcoming, the cinema has worked before: the night before a
        # new week (CineStar, Thursday 2026-12-10). ok, nothing written.
        (0, [3, 3, 3], 0, False),
        (0, [3, 3, 3], 2, True),  # shows still upcoming: a zero result is a failure
        (0, [], 0, True),  # a cinema that never worked: a zero result is a failure
        (9, [19, 19, 19], None, True),  # no database: the run history alone
    ],
)
def test_guard_with_upcoming(
    count: int, history: list[int], upcoming: int | None, fails: bool
) -> None:
    assert (guard_reason(count, history, upcoming) is not None) is fails


@pytest.mark.parametrize(
    ("listed_ago", "fails"),
    [
        (None, False),  # no database: nothing to compare
        (timedelta(hours=3), False),  # the night before a new week
        (timedelta(hours=24), False),
        # A day without listing anything: the site is broken, not between weeks (audit F-003).
        (timedelta(hours=24, minutes=1), True),
        (timedelta(days=5), True),
    ],
)
def test_nothing_listed_is_ok_for_24_hours_only(listed_ago: timedelta | None, fails: bool) -> None:
    reason = guard_reason(0, [3, 3, 3], 0, listed_ago)
    assert (reason is not None) is fails
    if reason:
        assert reason.startswith("zero result") and "last run that listed shows" in reason


def test_a_site_that_says_it_has_nothing_stays_ok_past_24_hours() -> None:
    """Chalo Central Park, 2026-12-21/22: "No movies found for this date" on every day, the
    last listing 45 h old. The site said so itself: not a broken scraper."""
    assert guard_reason(0, [4], 0, timedelta(hours=45), confirmed_empty=True) is None
    assert guard_reason(0, [4], 0, timedelta(hours=45)) is not None


@pytest.mark.parametrize(
    ("history", "upcoming"),
    [
        ([4], 2),  # shows still upcoming: the message contradicts the database
        ([], 0),  # a cinema that never worked
        ([4], None),  # no database
    ],
)
def test_a_confirmed_empty_site_lifts_only_the_24_hour_limit(
    history: list[int], upcoming: int | None
) -> None:
    assert guard_reason(0, history, upcoming, None, confirmed_empty=True) is not None


def test_messages_explain_the_guard() -> None:
    assert "zero result" in (guard_reason(0, []) or "")
    assert "median" in (guard_reason(1, [19, 19, 19]) or "")
