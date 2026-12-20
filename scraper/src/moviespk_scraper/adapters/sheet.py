"""Group F: cinema-managed schedule sheet (research/schedule-feed-proposal.md).

For cinemas that publish no usable schedule online. The **cinema's own staff** keep their
programme in a Google Sheet they own and publish it to the web as CSV. We only read it.

* **Authorization.** Config validation requires ``robots_policy: permission_granted`` and a
  ``permission_ref`` to the cinema's stored written consent for every ``sheet`` cinema, so
  nothing is read without it (ADR-0001). docs.google.com's robots.txt allows
  ``/spreadsheet`` paths in any case.
* **Config.** ``base_url: https://docs.google.com``;
  ``branch: <published key>:<Schedule tab gid>:<About tab gid>``, from the
  "Publish to the web" link (``/spreadsheets/d/e/<key>/pub?gid=<gid>``).
* **Requests.** Two GETs per run: the ``Schedule`` tab and the ``About`` tab, as CSV.
* **Schedule tab.** The header row must be exactly :data:`COLUMNS`, otherwise drift. One row
  per show:

  - ``date`` is ``YYYY-MM-DD`` and ``time`` is 24 h ``HH:MM``. A show at 00:30 goes on the
    next date's row; nothing is guessed.
  - Rows for another ``cinema_id`` (one sheet may serve several of an operator's cinemas)
    and the template's ``EXAMPLE`` row are skipped.
  - ``status`` is empty or ``on`` to list the show, or ``cancelled`` to leave it out (it
    is then cancelled like any show that disappears from a source).
  - ``ticket_price_pkr`` is not used.

* **Bad rows.** A row with an unreadable date or time, no title, an unknown status, or a
  non-https booking link is skipped and counted. If more than 20% of this cinema's rows
  are bad, the format is broken: drift, and nothing is published this run. The same
  (date, time, hall, title) twice is kept once. Two different titles in the same hall at
  the same time are both dropped, because we cannot tell which is right.
* **About tab.** Two columns, ``key,value``, with a ``last_updated`` row
  (``YYYY-MM-DD HH:MM`` or ``YYYY-MM-DD``, Pakistan time) that staff set after each edit.
  If it is missing, unreadable, in the future, or older than :data:`STALE_AFTER`, the run
  fails with :class:`StaleSheetError`. Nothing is written and an alert opens; the cinema's
  existing shows only run out as their dates pass.
* **Unpublished sheet.** 401, 403 or 404 means the cinema withdrew it: ``blocked``. We
  never look for another copy.

No seat data (``seats_allowed: false``).
"""

from __future__ import annotations

import csv
import io
import re
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from urllib.parse import urlsplit

from ..core.config import CinemaConfig
from ..core.errors import BlockedError, ParseError, SchemaDriftError
from .base import (
    FetchMode,
    RawMovie,
    RawSeats,
    RawShowtime,
    RunContext,
    ShowRef,
    build_booking_url,
)

COLUMNS = (
    "cinema_id",
    "date",
    "time",
    "movie_title",
    "hall",
    "format",
    "language",
    "ticket_price_pkr",
    "booking_url",
    "status",
)
EXAMPLE_ID = "EXAMPLE"
PKT = timedelta(hours=5)
#: The About tab's last_updated may be at most this old (proposal §5).
STALE_AFTER = timedelta(days=8)
#: More bad rows than this share of the cinema's rows → the format is broken (drift).
MAX_BAD_SHARE = 0.20
#: Same lower bound as pipeline/validate.py ("outside now-2h..now+16d").
PAST_GRACE = timedelta(hours=2)
_CACHE_KEY = "sheet_shows"
_BRANCH = re.compile(r"^([A-Za-z0-9_-]+):(\d+):(\d+)$")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_TIME = re.compile(r"^(\d{1,2}):(\d{2})(?::\d{2})?$")
_SLUG = re.compile(r"[^a-z0-9]+")
_WITHDRAWN = frozenset({401, 403, 404})


class StaleSheetError(ParseError):
    """The About tab's ``last_updated`` is missing, unreadable, or too old. Run ``failed``."""


@dataclass(frozen=True)
class _Show:
    title: str
    starts_at: datetime  # naive, Pakistan time
    hall: str | None
    format_text: str | None
    language_text: str | None
    booking_url: str | None
    show_id: str


def parse_branch(branch: str | None, cinema_id: str) -> tuple[str, str, str]:
    """``<key>:<schedule gid>:<about gid>`` → its three parts, or drift."""
    match = _BRANCH.match(branch or "")
    if match is None:
        raise SchemaDriftError(
            f"sheet: cinema {cinema_id} needs branch '<published key>:<schedule gid>:<about gid>'"
        )
    return match.group(1), match.group(2), match.group(3)


def _rows(text: str, where: str) -> list[list[str]]:
    if text.lstrip().startswith("<"):
        raise SchemaDriftError(f"sheet: {where} returned HTML, not CSV")
    return [
        [cell.strip() for cell in row] for row in csv.reader(io.StringIO(text.lstrip("\ufeff")))
    ]


def parse_last_updated(text: str, where: str) -> datetime:
    """The About tab's ``last_updated`` value (naive, Pakistan time)."""
    for row in _rows(text, where):
        if len(row) >= 2 and row[0].lower() == "last_updated":
            value = row[1]
            for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M", "%Y-%m-%d"):
                try:
                    return datetime.strptime(value, fmt)
                except ValueError:
                    continue
            raise StaleSheetError(f"sheet: {where} last_updated {value!r} is not YYYY-MM-DD HH:MM")
    raise StaleSheetError(f"sheet: {where} has no last_updated row")


def check_fresh(updated: datetime, now_pkt: datetime, where: str) -> None:
    if updated > now_pkt + timedelta(days=1):
        raise StaleSheetError(f"sheet: {where} last_updated {updated:%Y-%m-%d} is in the future")
    if now_pkt - updated > STALE_AFTER:
        raise StaleSheetError(
            f"sheet: {where} last updated {updated:%Y-%m-%d %H:%M}, more than "
            f"{STALE_AFTER.days} days ago; nothing listed from it until staff update it"
        )


def _clock(value: str) -> time | None:
    match = _TIME.match(value)
    if match is None:
        return None
    hour, minute = int(match.group(1)), int(match.group(2))
    if hour > 23 or minute > 59:
        return None
    return time(hour, minute)


def _day(value: str) -> date | None:
    if not _DATE.match(value):
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def _https(value: str) -> bool:
    parts = urlsplit(value)
    return parts.scheme == "https" and bool(parts.netloc)


def parse_schedule(text: str, cinema_id: str, where: str) -> tuple[list[_Show], int]:
    """The Schedule tab → (this cinema's shows, number of bad rows). Drift on a changed
    header or when more than :data:`MAX_BAD_SHARE` of the cinema's rows are bad."""
    rows = _rows(text, where)
    if not rows or tuple(c.lower() for c in rows[0]) != COLUMNS:
        got = ",".join(rows[0]) if rows else "(empty)"
        raise SchemaDriftError(f"sheet: {where} header is {got!r}, expected {','.join(COLUMNS)}")
    mine = 0
    bad = 0
    shows: dict[tuple[datetime, str, str], _Show] = {}
    for row in rows[1:]:
        if not any(row):
            continue
        cells = dict(zip(COLUMNS, row + [""] * (len(COLUMNS) - len(row)), strict=False))
        if cells["cinema_id"] != cinema_id:
            continue  # the EXAMPLE row, or another of the operator's cinemas
        mine += 1
        day, clock = _day(cells["date"]), _clock(cells["time"])
        title = cells["movie_title"]
        status = cells["status"].lower()
        url = cells["booking_url"]
        if day is None or clock is None or not title or status not in ("", "on", "cancelled"):
            bad += 1
            continue
        if url and not _https(url):
            bad += 1
            continue
        if status == "cancelled":
            continue
        starts_at = datetime.combine(day, clock)
        hall = cells["hall"] or None
        key = (starts_at, (hall or "").lower(), title.lower())
        slug = _SLUG.sub("-", title.lower()).strip("-")
        shows.setdefault(
            key,
            _Show(
                title=title,
                starts_at=starts_at,
                hall=hall,
                format_text=cells["format"] or None,
                language_text=cells["language"] or None,
                booking_url=url or None,
                show_id=f"{starts_at:%Y-%m-%dT%H:%M}|{(hall or '').lower()}|{slug}",
            ),
        )
    # Two different titles in one hall at one time: we cannot tell which is right.
    by_slot: dict[tuple[datetime, str], list[tuple[datetime, str, str]]] = {}
    for key in shows:
        if key[1]:
            by_slot.setdefault((key[0], key[1]), []).append(key)
    for keys in by_slot.values():
        if len(keys) > 1:
            for key in keys:
                del shows[key]
            bad += len(keys)
    if mine and bad / mine > MAX_BAD_SHARE:
        raise SchemaDriftError(
            f"sheet: {where} has {bad} unusable rows of {mine} "
            f"(more than {MAX_BAD_SHARE:.0%}): check the date, time and status columns"
        )
    return sorted(shows.values(), key=lambda s: (s.starts_at, s.hall or "", s.title)), bad


class SheetAdapter:
    adapter_id = "sheet"
    fetch_mode: FetchMode = "json"  # a plain GET of a non-HTML body

    def _csv(self, ctx: RunContext, cinema: CinemaConfig, key: str, gid: str, tab: str) -> str:
        base = cinema.base_url.rstrip("/")
        url = f"{base}/spreadsheets/d/e/{key}/pub?gid={gid}&single=true&output=csv"
        resp = ctx.fetch(cinema, url)
        if resp.status_code in _WITHDRAWN:
            raise BlockedError(
                f"sheet: {cinema.id} {tab} tab answered {resp.status_code}: unpublished or "
                "withdrawn by the cinema; disable the cinema, never look for another copy"
            )
        if resp.status_code != 200:
            raise SchemaDriftError(f"sheet: {cinema.id} {tab} tab answered {resp.status_code}")
        return resp.text

    def _shows(self, ctx: RunContext, cinema: CinemaConfig) -> list[_Show]:
        cached = ctx.extra.get(_CACHE_KEY)
        if cached is not None:
            return cached  # type: ignore[return-value]
        key, schedule_gid, about_gid = parse_branch(cinema.branch, cinema.id)
        now_pkt = (ctx.now + PKT).replace(tzinfo=None)
        about = self._csv(ctx, cinema, key, about_gid, "About")
        check_fresh(parse_last_updated(about, f"{cinema.id} About"), now_pkt, cinema.id)
        schedule = self._csv(ctx, cinema, key, schedule_gid, "Schedule")
        shows, bad = parse_schedule(schedule, cinema.id, f"{cinema.id} Schedule")
        if bad:
            ctx.log.warning("sheet.rows_skipped", cinemaId=cinema.id, rows=bad)
        earliest = now_pkt - PAST_GRACE
        shows = [s for s in shows if s.starts_at >= earliest]
        ctx.extra[_CACHE_KEY] = shows
        return shows

    # --- adapter contract ------------------------------------------------------------

    def list_movies(self, ctx: RunContext, cinema: CinemaConfig) -> list[RawMovie]:
        seen: dict[str, RawMovie] = {}
        for show in self._shows(ctx, cinema):
            seen.setdefault(show.title.lower(), RawMovie(title=show.title))
        return list(seen.values())

    def list_showtimes(
        self, ctx: RunContext, cinema: CinemaConfig, days: int = 7
    ) -> list[RawShowtime]:
        last_day = (ctx.now + PKT).date() + timedelta(days=days)
        return [
            RawShowtime(
                movie_title=show.title,
                starts_at=show.starts_at,
                hall=show.hall,
                format_text=show.format_text,
                language_text=show.language_text,
                external_id=show.show_id,
                booking_url=show.booking_url
                or build_booking_url(cinema.booking_url_template, cinemaName=cinema.name),
            )
            for show in self._shows(ctx, cinema)
            if show.starts_at.date() <= last_day
        ]

    def fetch_seat_status(
        self, ctx: RunContext, cinema: CinemaConfig, show: ShowRef
    ) -> RawSeats | None:
        """No seat data in a sheet; never called (seats_allowed false)."""
        return None
