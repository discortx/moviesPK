"""Group D: Nueplex Cinemas, Karachi (plan §10.1; docs/cinema-investigation/nueplex.md).

The site keeps the visitor's chosen branch in its anonymous PHP session, so the adapter
makes the same three requests a visitor's browser does, in one fresh session per cinema:

1. ``POST /branch`` with ``branch=<id>`` (DHA 1, Askari IV 2). The answer is JSON
   ``{"movieCinema": [{"cinemaId", "cinema"}]}``: the branch's halls.
2. ``GET /``: the homepage, whose ``select#dateShowTime`` lists the dates the branch has
   shows for (``2026-Dec-06``), possibly with gaps (advance sales a week or two out).
3. ``POST /showtime.html`` with ``showDateTime=<date>&showMovie=All&showCinema=All``, once per
   listed date within the window: server-rendered HTML, ``div.cinema-heading h5`` (hall)
   followed by its ``li.show-time-li`` entries (``span.time``, ``h4`` title, labels).

A show after midnight carries an explicit label (``*Mon 7th December 2026``); that date is
used, and checked to be the listed day or the next. Every hall must be one of the halls
step 1 returned for this branch: anything else means the session was mixed up and is drift,
never published. No dates on the homepage (the branch choice did not stick) is drift too.

Coming soon (``list_upcoming``): the homepage's ``#comingg`` carousel, which is there only after
step 1. ``div.item`` holds ``h3`` (title), ``div.date`` ("Releasing on 08-Jan-2027"; absent
when no date is known), ``span.bg_grey`` (genres) and ``span.bg_blue`` (language, format).

The session cookie lives only in this cinema's requests: cinemas run in parallel on one
shared client, so the client never stores nueplex cookies (``isolate_cookies``) and the
adapter sends its own explicitly. Nothing is kept between runs (plan §10.2). Nueplex has
no web booking and publishes no seat counts.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from functools import partial
from typing import Any, TypeVar

import httpx
from selectolax.lexbor import LexborHTMLParser, LexborNode

from ..core.config import CinemaConfig
from ..core.errors import SchemaDriftError
from .base import (
    FetchMode,
    RawMovie,
    RawSeats,
    RawShowtime,
    RawUpcoming,
    RunContext,
    ShowRef,
)
from .listing_seats import listing_count, listing_status

BRANCH_PATH = "/branch"
SHOWTIME_PATH = "/showtime.html"
PKT = timedelta(hours=5)
#: Same lower bound as pipeline/validate.py ("outside now-2h..now+16d").
PAST_GRACE = timedelta(hours=2)
LATE_NIGHT_BEFORE_HOUR = 6
_CACHE_KEY = "nueplex_shows"
_T = TypeVar("_T")
_DATE_VALUE = re.compile(r"^\d{4}-[A-Z][a-z]{2}-\d{2}$")
_LATE_LABEL = re.compile(r"^\*\s*[A-Za-z]{3}\s+(\d{1,2})(?:st|nd|rd|th)\s+([A-Za-z]+)\s+(\d{4})$")
_FORMAT = re.compile(r"\b(2D|3D|IMAX|4DX)\b", re.I)
_RELEASING = re.compile(r"^Releasing on (\d{1,2}-[A-Z][a-z]{2}-\d{4})$")
_SHOW_NUMBER = re.compile(r"^\d+(?:st|nd|rd|th) Show$", re.I)


@dataclass(frozen=True)
class _Show:
    title: str
    starts_at: datetime
    hall: str
    format_text: str | None
    rating: str | None
    seats_available: int | None = None
    listing_status: str | None = None


def _text(node: LexborNode | None) -> str:
    return " ".join((node.text(separator=" ") if node is not None else "").split())


def _session_cookie(resp: httpx.Response, where: str) -> str:
    """The anonymous session the site opened with step 1 (``PHPSESSID=...``)."""
    for header in resp.headers.get_list("set-cookie"):
        name_value = header.split(";", 1)[0].strip()
        if name_value.upper().startswith("PHPSESSID=") and len(name_value) > len("PHPSESSID="):
            return name_value
    raise SchemaDriftError(f"nueplex: {where} branch answer opened no session")


def parse_halls(payload: str, where: str) -> frozenset[str]:
    """Step 1: the branch's hall names. Raises drift on anything unexpected."""
    try:
        data: Any = json.loads(payload)
    except ValueError as exc:
        raise SchemaDriftError(f"nueplex: {where} branch answer is not JSON") from exc
    halls = data.get("movieCinema") if isinstance(data, dict) else None
    if not isinstance(halls, list) or not halls:
        raise SchemaDriftError(f"nueplex: {where} branch answer has no halls")
    names = {str(h.get("cinema", "")).strip() for h in halls if isinstance(h, dict)}
    names.discard("")
    if not names:
        raise SchemaDriftError(f"nueplex: {where} branch answer has no hall names")
    return frozenset(names)


def parse_dates(page: str, where: str) -> list[date]:
    """Step 2: the dates in the homepage's date picker. Raises drift if there are none."""
    tree = LexborHTMLParser(page)
    values = [
        (o.attributes.get("value") or "").strip() for o in tree.css("select#dateShowTime option")
    ]
    days = [datetime.strptime(v, "%Y-%b-%d").date() for v in values if _DATE_VALUE.match(v)]
    if not days:
        raise SchemaDriftError(f"nueplex: {where} homepage lists no dates (branch not kept?)")
    return sorted(set(days))


def _start(time_text: str, labels: list[str], day: date, spot: str) -> datetime:
    clean = time_text.replace("*", "").strip().upper()
    try:
        moment = datetime.strptime(clean, "%I:%M %p").time()
    except ValueError as exc:
        raise SchemaDriftError(f"nueplex: {spot} has an unreadable time {time_text!r}") from exc
    explicit = None
    for label in labels:
        m = _LATE_LABEL.match(label)
        if m:
            try:
                explicit = datetime.strptime(" ".join(m.groups()), "%d %B %Y").date()
            except ValueError as exc:
                raise SchemaDriftError(f"nueplex: {spot} has an unreadable date {label!r}") from exc
    if explicit is not None:
        if explicit not in (day, day + timedelta(days=1)):
            raise SchemaDriftError(f"nueplex: {spot} is dated {explicit} under {day}")
        return datetime.combine(explicit, moment)
    when = datetime.combine(day, moment)
    if moment.hour < LATE_NIGHT_BEFORE_HOUR:
        when += timedelta(days=1)  # unlabelled late-night show: the next calendar day
    return when


def parse_showtimes(payload: str, day: date, halls: frozenset[str], where: str) -> list[_Show]:
    """Step 3: one day of one branch. Raises drift on anything unexpected."""
    tree = LexborHTMLParser(payload)
    root = tree.css_first("div#show")
    if root is None:
        raise SchemaDriftError(f"nueplex: {where} showtimes have no div#show")
    shows: list[_Show] = []
    hall: str | None = None
    for i, node in enumerate(root.css("div.cinema-heading h5, li.show-time-li")):
        if node.tag == "h5":
            hall = _text(node)
            if hall not in halls:
                raise SchemaDriftError(
                    f"nueplex: {where} lists hall {hall!r}, not one of this branch's"
                )
            continue
        spot = f"{where} show[{i}]"
        if hall is None:
            raise SchemaDriftError(f"nueplex: {spot} comes before any hall heading")
        title = _text(node.css_first("h4"))
        time_text = _text(node.css_first("span.time"))
        if not title or not time_text:
            raise SchemaDriftError(f"nueplex: {spot} has no title or no time")
        labels = [_text(s) for s in node.css("span.label")]
        fmt = next((m.group(1).upper() for x in labels if (m := _FORMAT.search(x))), None)
        rating = next(
            (
                x
                for x in labels
                if x
                and not _SHOW_NUMBER.match(x)
                and not _LATE_LABEL.match(x)
                and not _FORMAT.search(x)
            ),
            None,
        )
        shows.append(
            _Show(
                title,
                _start(time_text, labels, day, spot),
                hall,
                fmt,
                rating,
                listing_count(node),
                listing_status(node),
            )
        )
    return shows


def parse_upcoming(page: str, where: str) -> list[RawUpcoming]:
    """The homepage's coming-soon carousel. Raises drift when it is missing or undated."""
    root = LexborHTMLParser(page).css_first("#comingg")
    if root is None:
        raise SchemaDriftError(f"nueplex: {where} homepage has no #comingg (branch not kept?)")
    items = root.css("div.item")
    found = []
    for item in items:
        title = _text(item.css_first("h3"))
        m = _RELEASING.match(_text(item.css_first("div.date")))
        if m is None:
            continue  # announced without a date
        if not title:
            raise SchemaDriftError(f"nueplex: {where} has a coming-soon movie without a title")
        labels = [_text(s) for s in item.css("span.bg_blue")]
        movie = RawMovie(
            title=title,
            genres=tuple(g for s in item.css("span.bg_grey") if (g := _text(s))),
            languages=tuple(x for x in labels if x and not _FORMAT.search(x)),
            # Cut off in the middle of a sentence by the site itself.
            synopsis=(_text(item.css_first("section p")).rstrip(" .,;:") + "…")
            if _text(item.css_first("section p"))
            else None,
        )
        found.append(RawUpcoming(movie, datetime.strptime(m.group(1), "%d-%b-%Y").date()))
    if items and not found:
        raise SchemaDriftError(f"nueplex: {where} lists coming-soon movies without a date")
    return found


class NueplexAdapter:
    adapter_id = "nueplex"
    fetch_mode: FetchMode = "html"

    def _shows(self, ctx: RunContext, cinema: CinemaConfig, days: int) -> list[_Show]:
        cached = ctx.extra.get(_CACHE_KEY)
        if cached is not None:
            return cached  # type: ignore[return-value]
        if not cinema.branch:
            raise SchemaDriftError(f"nueplex: cinema {cinema.id} has no branch id")
        base = cinema.base_url.rstrip("/")
        resp, session = self._open(ctx, cinema, base)
        halls = self._parsed(ctx, cinema, "branch", resp, lambda: parse_halls(resp.text, cinema.id))
        home = self._ok(ctx.fetch(cinema, base + "/", headers=session))
        listed = self._parsed(ctx, cinema, "home", home, lambda: parse_dates(home.text, cinema.id))

        today = (ctx.now + PKT).date()
        window = [d for d in listed if today <= d < today + timedelta(days=days)]
        shows: list[_Show] = []
        for day in window:
            value = day.strftime("%Y-%b-%d")
            form = {"showDateTime": value, "showMovie": "All", "showCinema": "All"}
            page = self._ok(ctx.post_form(cinema, base + SHOWTIME_PATH, form, headers=session))
            where = f"{cinema.id} {day.isoformat()}"
            shows += self._parsed(
                ctx,
                cinema,
                f"showtime-{day.isoformat()}",
                page,
                partial(parse_showtimes, page.text, day, halls, where),
            )
        if window and not shows:
            raise SchemaDriftError(f"nueplex: {cinema.id} has listed dates but no shows")
        # Already over (the site lists the whole day): not invalid, just not wanted.
        earliest = (ctx.now + PKT).replace(tzinfo=None) - PAST_GRACE
        shows = [s for s in shows if s.starts_at >= earliest]
        ctx.extra[_CACHE_KEY] = shows
        return shows

    def _open(
        self, ctx: RunContext, cinema: CinemaConfig, base: str
    ) -> tuple[httpx.Response, dict[str, str]]:
        """Step 1: choose the branch; its answer, and the header that carries the choice."""
        # Cinemas run in parallel on one shared client: this cinema keeps its own session
        # cookie and sends it explicitly; the shared client never stores nueplex cookies.
        ctx.http.isolate_cookies(base)
        form = {"branch": cinema.branch or ""}
        resp = self._ok(ctx.post_form(cinema, base + BRANCH_PATH, form))
        return resp, {"Cookie": _session_cookie(resp, cinema.id)}

    def list_upcoming(self, ctx: RunContext, cinema: CinemaConfig) -> list[RawUpcoming]:
        base = cinema.base_url.rstrip("/")
        _, session = self._open(ctx, cinema, base)
        page = self._ok(ctx.fetch(cinema, base + (cinema.upcoming_path or "/"), headers=session))
        return self._parsed(
            ctx, cinema, "upcoming", page, lambda: parse_upcoming(page.text, cinema.id)
        )

    @staticmethod
    def _ok(resp: httpx.Response) -> httpx.Response:
        if resp.status_code != 200:
            path = resp.request.url.path if resp.request else "?"
            raise SchemaDriftError(f"nueplex: {path} answered {resp.status_code}")
        return resp

    @staticmethod
    def _parsed(
        ctx: RunContext,
        cinema: CinemaConfig,
        name: str,
        resp: httpx.Response,
        parse: Callable[[], _T],
    ) -> _T:
        """Run ``parse``; on drift keep the payload for diagnosis, then re-raise."""
        try:
            return parse()
        except SchemaDriftError:
            ctx.save_debug(cinema, name, resp)
            raise

    # --- adapter contract ------------------------------------------------------------

    def list_movies(self, ctx: RunContext, cinema: CinemaConfig) -> list[RawMovie]:
        seen: dict[str, RawMovie] = {}
        for show in self._shows(ctx, cinema, 7):
            if show.title not in seen:
                seen[show.title] = RawMovie(title=show.title, rating=show.rating)
        return list(seen.values())

    def list_showtimes(
        self, ctx: RunContext, cinema: CinemaConfig, days: int = 7
    ) -> list[RawShowtime]:
        booking = str(cinema.booking_url_template) if cinema.booking_url_template else None
        return [
            RawShowtime(
                movie_title=show.title,
                seats_available=show.seats_available if cinema.seats_allowed else None,
                listing_status=show.listing_status if cinema.seats_allowed else None,
                starts_at=show.starts_at,
                hall=show.hall,
                format_text=show.format_text,
                booking_url=booking,  # no web booking exists: the cinema's site
            )
            for show in self._shows(ctx, cinema, days)
        ]

    def fetch_seat_status(
        self, ctx: RunContext, cinema: CinemaConfig, show: ShowRef
    ) -> RawSeats | None:
        """Only check the public listing. No per-show booking request."""
        return None
