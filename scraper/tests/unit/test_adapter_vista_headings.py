"""Vista date headings: CUE Cinemas prints ``h4.session-date`` only on the first ``div.session``
of a day; later blocks of the same day inherit it (docs/cinema-investigation/vista.md).

The pages below copy the structure of CUE's details page as seen on 2026-12-19; titles, ids
and times are made up (no CUE page is stored: CUE is not configured, pending permission).
Existing Universal and CineStar output is covered by the snapshot tests in
test_adapter_vista.py, which must stay unchanged.
"""

from __future__ import annotations

from datetime import datetime

import httpx
import pytest

from moviespk_scraper.adapters.vista import VistaAdapter
from moviespk_scraper.core.config import CinemaConfig, load_config
from moviespk_scraper.core.errors import SchemaDriftError

BRANCH = "1001"


def cinema() -> CinemaConfig:
    # Any Vista cinema will do for parsing; only the branch id is checked against the links.
    return load_config().cinema("cinestar-township-lahore").model_copy(update={"branch": BRANCH})


def link(session_id: str, stamp: str) -> str:
    return (
        f'<a href="//cue.test/Ticketing/visSelectTickets.aspx?cinemacode={BRANCH}'
        f'&amp;txtSessionId={session_id}&amp;visLang=1" class="session-time ">'
        f'<time datetime="{stamp}">x</time></a>'
    )


def block(heading: str | None, *links: str) -> str:
    h4 = f'<h4 class="session-date">{heading}</h4>' if heading is not None else ""
    return f'<div class="session">{h4}{"".join(links)}</div>'


def film(movie_id: str, title: str, *blocks: str) -> str:
    return (
        f'<div class="film-item" data-movie-id="{movie_id}">'
        f'<h3 class="film-title">{title}</h3>{"".join(blocks)}</div>'
    )


def page(*films: str) -> httpx.Response:
    return httpx.Response(200, text=f'<div class="film-list">{"".join(films)}</div>')


def starts(*films: str) -> list[tuple[str, datetime]]:
    parsed = VistaAdapter._parse(page(*films), cinema())
    return [(f.title, s.starts_at) for f in parsed for s in f.sessions]


SAT = "Saturday, 19 December 2026"
SUN = "Sunday, 20 December 2026"


def test_blocks_without_a_heading_inherit_the_previous_date() -> None:
    """CUE: one heading, then more blocks of the same day without one."""
    assert starts(
        film(
            "HO1",
            "Avengers",
            block(SAT, link("1", "2026-12-19T23:45:00")),
            block(None, link("2", "2026-12-19T14:00:00"), link("3", "2026-12-19T17:00:00")),
        )
    ) == [
        ("Avengers", datetime(2026, 12, 19, 23, 45)),
        ("Avengers", datetime(2026, 12, 19, 14, 0)),
        ("Avengers", datetime(2026, 12, 19, 17, 0)),
    ]


def test_repeated_explicit_headings_still_work() -> None:
    """Universal / CineStar: every block carries its (possibly repeated) heading."""
    assert starts(
        film(
            "HO1",
            "Dune",
            block(SAT, link("1", "2026-12-19T15:00:00")),
            block(SAT, link("2", "2026-12-19T18:00:00")),
        )
    ) == [("Dune", datetime(2026, 12, 19, 15, 0)), ("Dune", datetime(2026, 12, 19, 18, 0))]


def test_each_day_starts_a_new_inheritance() -> None:
    shows = starts(
        film(
            "HO1",
            "Jumanji",
            block(SAT, link("1", "2026-12-19T12:00:00")),
            block(None, link("2", "2026-12-19T20:00:00")),
            block(SUN, link("3", "2026-12-20T12:00:00")),
            block(None, link("4", "2026-12-20T20:00:00")),
        )
    )
    assert [s for _, s in shows] == [
        datetime(2026, 12, 19, 12, 0),
        datetime(2026, 12, 19, 20, 0),
        datetime(2026, 12, 20, 12, 0),
        datetime(2026, 12, 20, 20, 0),
    ]


def test_midnight_show_in_an_inherited_block_keeps_its_calendar_date() -> None:
    """A 00:30 show listed under Saturday's (inherited) heading starts on Sunday 00:30."""
    assert starts(
        film(
            "HO1",
            "Avengers",
            block(SAT, link("1", "2026-12-19T21:00:00")),
            block(None, link("2", "2026-12-20T00:30:00")),
        )
    )[1] == ("Avengers", datetime(2026, 12, 20, 0, 30))


def test_an_inherited_date_is_still_checked_against_each_show() -> None:
    """07:00 next morning is not a late-night show of the inherited day: drift."""
    with pytest.raises(SchemaDriftError, match="disagrees with its heading"):
        starts(
            film(
                "HO1",
                "Avengers",
                block(SAT, link("1", "2026-12-19T21:00:00")),
                block(None, link("2", "2026-12-20T07:00:00")),
            )
        )


def test_a_block_before_any_heading_is_drift() -> None:
    with pytest.raises(SchemaDriftError, match="no date heading before it"):
        starts(film("HO1", "Avengers", block(None, link("1", "2026-12-19T21:00:00"))))


def test_headings_are_not_carried_from_one_film_to_the_next() -> None:
    with pytest.raises(SchemaDriftError, match="no date heading before it"):
        starts(
            film("HO1", "Avengers", block(SAT, link("1", "2026-12-19T21:00:00"))),
            film("HO2", "Dune", block(None, link("2", "2026-12-19T15:00:00"))),
        )


@pytest.mark.parametrize("heading", ["", "19/12/2026", "Someday, 40 December 2026"])
def test_a_present_but_malformed_heading_is_still_drift(heading: str) -> None:
    with pytest.raises(SchemaDriftError, match="unparseable session-date heading"):
        starts(film("HO1", "Avengers", block(heading, link("1", "2026-12-19T21:00:00"))))


def test_a_malformed_heading_after_a_good_one_is_drift() -> None:
    with pytest.raises(SchemaDriftError, match="unparseable session-date heading"):
        starts(
            film(
                "HO1",
                "Avengers",
                block(SAT, link("1", "2026-12-19T21:00:00")),
                block("tomorrow", link("2", "2026-12-20T21:00:00")),
            )
        )


def group(labels: str, *links: str) -> str:
    """CUE's icons: one list (``|`` between the labels) above the links it describes."""
    icons = "".join(f'<img alt="{label}">' for label in labels.split("|") if label)
    return (
        f'<div class="session-times"><div class="session-attributes-list">{icons}</div>'
        f"{''.join(links)}</div>"
    )


def test_grouped_labels_name_the_hall_of_their_own_group_only() -> None:
    content = page(
        film(
            "HO1",
            "Film",
            block(
                SAT,
                group(
                    "MAXIMUS",
                    link("1", "2026-12-19T19:00:00"),
                    link("2", "2026-12-19T22:00:00"),
                ),
                group("Screen 2", link("3", "2026-12-19T19:00:00")),
            ),
        )
    )
    shows = VistaAdapter._parse(content, cinema())[0].sessions
    assert [s.hall for s in shows] == ["MAXIMUS", "MAXIMUS", "Screen 2"]
    assert [s.attributes for s in shows] == [("MAXIMUS",), ("MAXIMUS",), ("Screen 2",)]


@pytest.mark.parametrize(
    ("labels", "hall", "fmt", "language"),
    [
        ("3D|MAXIMUS", "MAXIMUS", "3D", None),
        ("SCREEN 6|Urdu", "SCREEN 6", None, "Urdu"),
        # Two halls: the page does not say which one, so the hall stays unknown.
        ("3D|PLATINUM 7|PLATINUM 8", None, "3D", None),
        ("SCREEN 6|SCREEN 6", "SCREEN 6", None, None),
        # An evening is not a hall.
        (".Sunday Night", None, None, None),
        ("Fri Night|Screen 1", "Screen 1", None, None),
        ("Fri Night|Urdu", None, None, "Urdu"),
        ("", None, None, None),
    ],
)
def test_grouped_labels_give_hall_format_and_language(
    labels: str, hall: str | None, fmt: str | None, language: str | None
) -> None:
    content = page(film("HO1", "Film", block(SAT, group(labels, link("1", "2026-12-19T19:00:00")))))
    (show,) = VistaAdapter._parse(content, cinema())[0].sessions
    assert (show.hall, show.format_text, show.language_text) == (hall, fmt, language)
    # The seat lookup compares the labels as printed.
    assert show.attributes == tuple(a for a in labels.split("|") if a)


def test_a_link_with_its_own_icon_ignores_the_group() -> None:
    entry = link("1", "2026-12-19T19:00:00").replace("<time", '<img alt="Gold"><time')
    content = page(film("HO1", "Film", block(SAT, group("3D|MAXIMUS", entry))))
    (show,) = VistaAdapter._parse(content, cinema())[0].sessions
    assert (show.hall, show.format_text, show.attributes) == ("Gold", None, ("Gold",))


def test_status_is_never_a_screen_or_quicktickets_label():
    entry = link("1", "2026-12-19T19:00:00").replace("<time", '<img alt="Sold Out"><time')
    content = page(film("HO1", "Film", block(SAT, entry)))
    (show,) = VistaAdapter._parse(content, cinema())[0].sessions
    assert show.hall is None and show.attributes == () and show.listing_status == "sold_out"
