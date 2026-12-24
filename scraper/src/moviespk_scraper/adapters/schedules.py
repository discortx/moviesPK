"""Group C: the schedules platform behind The Arena and CineGold Plex (plan §10.1;
docs/cinema-investigation/schedules.md).

Both sites load their schedule with the same request their own pages make:
``POST /api/get_schedules`` with ``branchId`` and ``showDate`` (``YYYY-MM-DD``), plus
``loungeId`` at CineGold Plex, where each branch has several lounges. The answer is JSON
``{"status", "message"}`` whose ``message`` is an HTML fragment, in one of two layouts:

- The Arena: ``table.showtimes-table`` → ``tr.showtime-item`` rows; the title is the poster's
  ``alt``, the ``h3`` reads ``"Title- 3D English"``, times are ``td.movie_times``
  booking buttons (``.showtime-btn``, the clock in ``.showtime-time``) since 2026-12-23, and
  plain ``td.movie_times span`` before that (still read).
- CineGold Plex: ``div.movie-section`` blocks; ``p`` holds the title and
  ``span.watch-lang`` (``"3D English"``), times are the ``li`` entries.

"No Schedule Available!" (Arena: status ``success``; CineGold: status ``warning``) means no
shows that day. Any other status, or HTML in neither layout, is drift (never guessed).

One request per day and lounge, from today (PKT) to at most today + 14 (``FETCH_DAYS``),
stopping after ``EMPTY_DAYS_STOP`` days in a row with no shows (2026-12-16: The Arena
published 9 days, CineGold 3; asking for every day of the range would mostly find empty
days). Each request goes through the shared client (robots, throttle, budget). A time
before 06:00 under a day is a late-night show on the next calendar day. Both sites list
today's shows that have already happened; those older than the validator's window (now -
2 h) are left out here, so they never count as invalid. Neither site publishes seat counts
or per-show booking links.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

import httpx
from selectolax.lexbor import LexborHTMLParser, LexborNode

from ..core.config import CinemaConfig
from ..core.errors import SchemaDriftError
from .base import FetchMode, RawMovie, RawSeats, RawShowtime, RunContext, ShowRef
from .listing_seats import listing_count, listing_status

SCHEDULES_PATH = "/api/get_schedules"
NO_SCHEDULE = "no schedule available"
FORMATS = frozenset({"2D", "3D", "IMAX", "4DX"})
LATE_NIGHT_BEFORE_HOUR = 6
PKT = timedelta(hours=5)
_CACHE_KEY = "schedules_shows"
#: Days fetched at most: today to today + 14, the run's range (runner.SHOWTIME_DAYS).
FETCH_DAYS = 15
#: Stop after this many days in a row without a show (in any lounge).
EMPTY_DAYS_STOP = 3
#: Same lower bound as pipeline/validate.py ("outside now-2h..now+16d").
PAST_GRACE = timedelta(hours=2)


@dataclass(frozen=True)
class _Show:
    title: str
    starts_at: datetime
    hall: str | None
    format_text: str | None
    language_text: str | None
    seats_available: int | None = None
    listing_status: str | None = None


def _text(node: LexborNode | None) -> str:
    return " ".join((node.text(separator=" ") if node is not None else "").split())


def _split_label(label: str) -> tuple[str | None, str | None]:
    """``"3D English"`` → (``"3D"``, ``"English"``); ``"2D"`` → (``"2D"``, None)."""
    words = label.split()
    if not words:
        return None, None
    if words[0].upper() in FORMATS:
        return words[0].upper(), " ".join(words[1:]) or None
    return None, " ".join(words) or None


def _clock(value: str, day: date, where: str) -> datetime:
    try:
        moment = datetime.strptime(value.strip().upper(), "%I:%M %p")
    except ValueError as exc:
        raise SchemaDriftError(f"schedules: {where} has an unreadable time {value!r}") from exc
    when = datetime.combine(day, moment.time())
    if moment.hour < LATE_NIGHT_BEFORE_HOUR:
        when += timedelta(days=1)  # listed under the evening it belongs to
    return when


def _arena_times(row: LexborNode) -> list[tuple[str, LexborNode]]:
    """Each show's clock text and the node that carries its seat labels. A booking button
    without a clock keeps its empty text, so ``_clock`` reports it as drift."""
    buttons = row.css("td.movie_times .showtime-btn")
    if buttons:
        return [(_text(b.css_first(".showtime-time")), b) for b in buttons]
    return [(_text(s), s) for s in row.css("td.movie_times span") if _text(s)]


def parse_schedule(payload: str, day: date, hall: str | None, where: str) -> list[_Show]:
    """One day (and lounge) from the JSON answer. Raises drift on anything unexpected."""
    try:
        data: Any = json.loads(payload)
    except ValueError as exc:
        raise SchemaDriftError(f"schedules: {where} is not JSON") from exc
    if not isinstance(data, dict) or not isinstance(data.get("message"), str):
        raise SchemaDriftError(f"schedules: {where} has no status/message")
    status, message = data.get("status"), data["message"]
    tree = LexborHTMLParser(message)
    visible = _text(tree.body).lower()
    if status in ("success", "warning") and NO_SCHEDULE in visible:
        return []
    if status != "success":
        raise SchemaDriftError(f"schedules: {where} answered status {status!r}")

    shows: list[_Show] = []
    rows = tree.css("table.showtimes-table tr.showtime-item")
    blocks = tree.css("div.movie-section")
    if rows:
        for i, row in enumerate(rows):
            spot = f"{where} row[{i}]"
            img = row.css_first("td.movie_img img")
            heading = _text(row.css_first("td.movie_description h3"))
            title = ((img.attributes.get("alt") if img is not None else None) or "").strip()
            label = heading.rsplit("- ", 1)[1] if "- " in heading else ""
            if not title:
                title = heading.rsplit("- ", 1)[0].strip()
            slots = _arena_times(row)
            if not title or not slots:
                raise SchemaDriftError(f"schedules: {spot} has no title or no times")
            fmt, lang = _split_label(label)
            shows += [
                _Show(
                    title,
                    _clock(clock, day, spot),
                    hall,
                    fmt,
                    lang,
                    listing_count(node),
                    listing_status(node),
                )
                for clock, node in slots
            ]
    elif blocks:
        for i, block in enumerate(blocks):
            spot = f"{where} movie-section[{i}]"
            p = block.css_first(".show-popup-title p")
            lang_node = p.css_first("span.watch-lang") if p is not None else None
            label = _text(lang_node)
            whole = _text(p)
            title = whole[: len(whole) - len(label)].strip() if label else whole
            times = block.css(".showtime-timings li")
            if not title or not times:
                raise SchemaDriftError(f"schedules: {spot} has no title or no times")
            fmt, lang = _split_label(label)
            shows += [
                _Show(
                    title,
                    _clock(_text(t), day, spot),
                    hall,
                    fmt,
                    lang,
                    listing_count(t),
                    listing_status(t),
                )
                for t in times
                if _text(t)
            ]
    else:
        raise SchemaDriftError(f"schedules: {where} is in neither known layout")
    return shows


class SchedulesAdapter:
    adapter_id = "schedules"
    fetch_mode: FetchMode = "json"

    def __init__(self, fetch_days: int = FETCH_DAYS) -> None:
        #: Fewer days for fixtures captured with a shorter range.
        self.fetch_days = fetch_days

    def _shows(self, ctx: RunContext, cinema: CinemaConfig) -> list[_Show]:
        """Every show fetched for the run, once (``list_movies`` and ``list_showtimes``
        share it); ``list_showtimes`` narrows it to the days asked for."""
        cached = ctx.extra.get(_CACHE_KEY)
        if cached is not None:
            return cached  # type: ignore[return-value]
        if not cinema.branch:
            raise SchemaDriftError(f"schedules: cinema {cinema.id} has no branch id")
        url = cinema.base_url.rstrip("/") + SCHEDULES_PATH
        today = (ctx.now + PKT).date()
        lounges: list[tuple[str | None, str | None]] = list(cinema.lounges.items()) or [
            (None, None)
        ]
        shows: list[_Show] = []
        empty_days = 0
        for offset in range(self.fetch_days):
            day = today + timedelta(days=offset)
            day_shows: list[_Show] = []
            for lounge_id, lounge_name in lounges:
                form = {"branchId": cinema.branch, "showDate": day.isoformat()}
                if lounge_id is not None:
                    form["loungeId"] = lounge_id
                where = f"{cinema.id} {day.isoformat()}" + (
                    f" lounge {lounge_id}" if lounge_id else ""
                )
                resp: httpx.Response = ctx.post_form(cinema, url, form)
                if resp.status_code != 200:
                    raise SchemaDriftError(f"schedules: {where} answered {resp.status_code}")
                try:
                    day_shows += parse_schedule(resp.text, day, lounge_name, where)
                except SchemaDriftError:
                    ctx.save_debug(cinema, f"schedule-{day.isoformat()}-{lounge_id or 'all'}", resp)
                    raise
            shows += day_shows
            empty_days = 0 if day_shows else empty_days + 1
            if empty_days >= EMPTY_DAYS_STOP:
                break
        # Already over (the sites list the whole day): not invalid, just not wanted.
        earliest = (ctx.now + PKT).replace(tzinfo=None) - PAST_GRACE
        shows = [s for s in shows if s.starts_at >= earliest]
        ctx.extra[_CACHE_KEY] = shows
        return shows

    # --- adapter contract ------------------------------------------------------------

    def list_movies(self, ctx: RunContext, cinema: CinemaConfig) -> list[RawMovie]:
        seen: dict[str, RawMovie] = {}
        for show in self._shows(ctx, cinema):
            if show.title not in seen:
                langs = (show.language_text,) if show.language_text else ()
                seen[show.title] = RawMovie(title=show.title, languages=langs)
        return list(seen.values())

    def list_showtimes(
        self, ctx: RunContext, cinema: CinemaConfig, days: int = 7
    ) -> list[RawShowtime]:
        booking = str(cinema.booking_url_template) if cinema.booking_url_template else None
        last_day = (ctx.now + PKT).date() + timedelta(days=days)
        return [
            RawShowtime(
                movie_title=show.title,
                seats_available=show.seats_available if cinema.seats_allowed else None,
                listing_status=show.listing_status if cinema.seats_allowed else None,
                starts_at=show.starts_at,
                hall=show.hall,
                format_text=show.format_text,
                language_text=show.language_text,
                booking_url=booking,  # the cinema's schedule page: no per-show link exists
            )
            for show in self._shows(ctx, cinema)
            if show.starts_at.date() <= last_day
        ]

    def fetch_seat_status(
        self, ctx: RunContext, cinema: CinemaConfig, show: ShowRef
    ) -> RawSeats | None:
        """Only check the public listing. No per-show booking request."""
        return None
