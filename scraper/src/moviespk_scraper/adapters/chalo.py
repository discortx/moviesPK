"""Chalo Cinemas, Lahore (docs/cinema-investigation/chalo.md).

The site's own showtimes page is server-rendered, one branch and one day per request::

    GET /showtimes?branch=<branch>&date=<YYYY-MM-DD>

    select#branchSel > option[value=<branch>][selected]     the branch actually shown
    div.date-pills > a.date-pill[.active][data-date]          today .. today + 6 only
    div.movie-card
        h3.movie-title                                         "Avengers: Doomsday"
        .movie-genres                                          "2D • Urdu"
        a.showtime-badge[onclick="openBookingModal('<title>', '<h:mm am>', '<show id>')"]

A day without shows says "No movies found for this date" and has no ``div.movie-card``.
Anything else unexpected is drift (never guessed). When every day fetched says so, the run
sets ``RunContext.listing_confirmed_empty``: the site has said it has nothing scheduled, so
the zero-result guard keeps the run ``ok`` past its 24 h limit (pipeline/reconcile.py).
(Central Park listed nothing after 2026-12-20, which failed the hourly runs from 2026-12-21.)

Late-night shows: a time before 06:00 listed under date D is the last show of D's evening,
so it starts on D + 1. Evidence (2026-12-19/20): each screen's shows for a day are one
consecutive run of show ids in chronological order, and the "12:30 am" show is always the
last id of its run, 2.5 h after that screen's 10:00 pm show (19 Dec: 49991 11:00 am …
49995 10:00 pm, 49996 12:30 am; 20 Dec: … 50001 10:00 pm, 50002 12:30 am; 21 Dec: … 50015).
This is the same convention as The Arena and CineGold Plex, whose ticketing comes from the
same vendor (Total Soft Tech's Cine Master; Chalo runs its own instance of it). The site
lists the whole day, including shows already over; those older than the validator's
window (now - 2 h) are left out here.

Not used: ``.movie-genres``'s language (every film is tagged "Urdu" there, English releases
included, so it reads as a default rather than the screening language); the booking modal
and its endpoints (``/home/get_movie_schedule``, ``/home/get_show_seats``: a login-only
booking flow). No seat data is published with the listing, so seat status stays unknown.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta

import httpx
from selectolax.lexbor import LexborHTMLParser, LexborNode

from ..core.config import CinemaConfig
from ..core.errors import SchemaDriftError
from .base import (
    FetchMode,
    RawMovie,
    RawSeats,
    RawShowtime,
    RunContext,
    ShowRef,
    build_booking_url,
)
from .listing_seats import listing_count, listing_status

SHOWTIMES_PATH = "/showtimes"
NO_MOVIES = "no movies found for this date"
FORMATS = frozenset({"2D", "3D", "IMAX", "4DX"})
LATE_NIGHT_BEFORE_HOUR = 6
PKT = timedelta(hours=5)
_CACHE_KEY = "chalo_shows"
#: Days fetched at most: today to today + 14, the run's range (runner.SHOWTIME_DAYS).
FETCH_DAYS = 15
#: Stop after this many days in a row without a show.
EMPTY_DAYS_STOP = 3
#: Same lower bound as pipeline/validate.py ("outside now-2h..now+16d").
PAST_GRACE = timedelta(hours=2)
_ONCLICK = re.compile(
    r"openBookingModal\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'([^']*)'\s*,\s*'(\d+)'\s*\)"
)


@dataclass(frozen=True)
class _Show:
    title: str
    starts_at: datetime
    show_id: str
    format_text: str | None
    seats_available: int | None = None
    listing_status: str | None = None


def _text(node: LexborNode | None) -> str:
    return " ".join((node.text(separator=" ") if node is not None else "").split())


def _format(label: str) -> str | None:
    """``"2D • Urdu"`` → ``"2D"``; the language part is not used (see the module notes)."""
    first = label.split("•")[0].strip().upper()
    return first if first in FORMATS else None


def _clock(value: str, day: date, where: str) -> datetime:
    try:
        moment = datetime.strptime(value.strip().upper(), "%I:%M %p")
    except ValueError as exc:
        raise SchemaDriftError(f"chalo: {where} has an unreadable time {value!r}") from exc
    when = datetime.combine(day, moment.time())
    if moment.hour < LATE_NIGHT_BEFORE_HOUR:
        when += timedelta(days=1)  # the last show of the evening listed under ``day``
    return when


def parse_day(html: str, day: date, branch: str, where: str) -> list[_Show]:
    """One branch and day of ``/showtimes``. Raises drift on anything unexpected."""
    tree = LexborHTMLParser(html)
    select = tree.css_first("select#branchSel")
    if select is None:
        raise SchemaDriftError(f"chalo: {where} has no branch selector")
    chosen = [o.attributes.get("value") for o in select.css("option") if "selected" in o.attributes]
    if chosen != [branch]:
        # A removed branch would otherwise show another branch's programme under ours.
        raise SchemaDriftError(f"chalo: {where} shows branch {chosen}, not {branch!r}")
    active = [
        p.attributes.get("data-date")
        for p in tree.css("a.date-pill")
        if "active" in (p.attributes.get("class") or "").split()
    ]
    if len(active) > 1 or (active and active[0] != day.isoformat()):
        raise SchemaDriftError(f"chalo: {where} shows date {active}, not {day.isoformat()}")

    cards = tree.css("div.movie-card")
    if not cards:
        if NO_MOVIES in _text(tree.body).lower():
            return []
        raise SchemaDriftError(f"chalo: {where} has neither films nor the no-films message")
    shows: list[_Show] = []
    for i, card in enumerate(cards):
        spot = f"{where} movie-card[{i}]"
        title = _text(card.css_first("h3.movie-title"))
        badges = card.css("a.showtime-badge")
        if not title or not badges:
            raise SchemaDriftError(f"chalo: {spot} has no title or no showtimes")
        fmt = _format(_text(card.css_first(".movie-genres")))
        for badge in badges:
            match = _ONCLICK.search(badge.attributes.get("onclick") or "")
            if match is None:
                raise SchemaDriftError(f"chalo: {spot} has a showtime without a show id")
            label, clock, show_id = match.groups()
            if label.replace("\\'", "'") != title:
                raise SchemaDriftError(f"chalo: {spot} show {show_id} is labelled {label!r}")
            shows.append(
                _Show(
                    title,
                    _clock(clock, day, spot),
                    show_id,
                    fmt,
                    listing_count(badge),
                    listing_status(badge),
                )
            )
    return shows


class ChaloAdapter:
    adapter_id = "chalo"
    fetch_mode: FetchMode = "html"

    def __init__(self, fetch_days: int = FETCH_DAYS) -> None:
        #: Fewer days for fixtures captured with a shorter range.
        self.fetch_days = fetch_days

    def _shows(self, ctx: RunContext, cinema: CinemaConfig) -> list[_Show]:
        cached = ctx.extra.get(_CACHE_KEY)
        if cached is not None:
            return cached  # type: ignore[return-value]
        if not cinema.branch:
            raise SchemaDriftError(f"chalo: cinema {cinema.id} has no branch id")
        base = cinema.base_url.rstrip("/") + SHOWTIMES_PATH
        today = (ctx.now + PKT).date()
        shows: list[_Show] = []
        seen: set[str] = set()
        empty_days = 0
        for offset in range(self.fetch_days):
            day = today + timedelta(days=offset)
            where = f"{cinema.id} {day.isoformat()}"
            url = f"{base}?branch={cinema.branch}&date={day.isoformat()}"
            resp: httpx.Response = ctx.fetch(cinema, url)
            if resp.status_code != 200:
                raise SchemaDriftError(f"chalo: {where} answered {resp.status_code}")
            try:
                day_shows = parse_day(resp.text, day, cinema.branch, where)
            except SchemaDriftError:
                ctx.save_debug(cinema, f"showtimes-{day.isoformat()}", resp)
                raise
            for show in day_shows:
                if show.show_id in seen:
                    raise SchemaDriftError(f"chalo: {where} repeats show id {show.show_id}")
                seen.add(show.show_id)
            shows += day_shows
            empty_days = 0 if day_shows else empty_days + 1
            if empty_days >= EMPTY_DAYS_STOP:
                break
        # parse_day returns no shows only for the site's "No movies found" message (anything
        # else is drift), so no show on any day fetched is the site saying it has nothing.
        ctx.listing_confirmed_empty = not shows
        earliest = (ctx.now + PKT).replace(tzinfo=None) - PAST_GRACE
        shows = [s for s in shows if s.starts_at >= earliest]
        ctx.extra[_CACHE_KEY] = shows
        return shows

    # --- adapter contract ------------------------------------------------------------

    def list_movies(self, ctx: RunContext, cinema: CinemaConfig) -> list[RawMovie]:
        seen: dict[str, RawMovie] = {}
        for show in self._shows(ctx, cinema):
            seen.setdefault(show.title, RawMovie(title=show.title))
        return list(seen.values())

    def list_showtimes(
        self, ctx: RunContext, cinema: CinemaConfig, days: int = 7
    ) -> list[RawShowtime]:
        last_day = (ctx.now + PKT).date() + timedelta(days=days)
        return [
            RawShowtime(
                movie_title=show.title,
                seats_available=show.seats_available if cinema.seats_allowed else None,
                listing_status=show.listing_status if cinema.seats_allowed else None,
                starts_at=show.starts_at,
                format_text=show.format_text,
                external_id=show.show_id,
                # The cinema's showtimes page: booking needs the site's own login.
                booking_url=build_booking_url(
                    cinema.booking_url_template, branch=cinema.branch, cinemaName=cinema.name
                ),
            )
            for show in self._shows(ctx, cinema)
            if show.starts_at.date() <= last_day
        ]

    def fetch_seat_status(
        self, ctx: RunContext, cinema: CinemaConfig, show: ShowRef
    ) -> RawSeats | None:
        """Only check the public listing. No per-show booking request."""
        return None
