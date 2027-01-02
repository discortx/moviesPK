"""Coming soon (design.md M34): the movies a chain has announced but not scheduled yet.

A chain publishes one list for all its branches, so the one cinema per chain with an
``upcoming_path`` in cinemas.yml asks for it, once per run and after every cinema's showtimes.
Nothing here touches showtimes, and a list that cannot be read never fails the job: the chain's
last good list stays, and each entry leaves the site when its date has passed.

* One document per chain and title in ``upcoming``: ``_id`` = ``chain|title key``, ``chain``,
  ``movieId``, ``releaseDate`` (the chain's own date; chains can differ), ``languages``,
  ``seenAt`` and ``expireAt`` (TTL, a week after the date). Two entries of one title (an Urdu
  dub beside the English film) become one, with the earliest date and both languages.
* The movie itself is an ordinary ``movies`` document, ``nowShowing: false`` while new, so its
  page keeps its address when showtimes begin (``announcedFor``, see upsert ``_same_film``).
* An empty list is not believed: it writes nothing, and the entries run out by date.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from typing import cast

from structlog.typing import FilteringBoundLogger

from ..adapters import registry
from ..adapters.base import RawUpcoming, RunContext, UpcomingAdapter
from ..core.circuit_breaker import CinemaBudget
from ..core.clock import PKT, pkt_date
from ..core.config import CinemaConfig
from ..core.http import ScraperHttpClient
from ..db import repositories as repo
from ..db.client import DB
from ..services.images import ImageStep
from .match import Matcher, MatchResult
from .normalize import NormalizedMovie, normalize_movie
from .upsert import alias_ops, upsert_movie
from .validate import SYNOPSIS_MAX, TITLE_MAX, cap, strip_html

KEEP_AFTER = timedelta(days=7)
#: A date further ahead than this is a mistake on the cinema's page.
MAX_AHEAD = timedelta(days=730)


@dataclass(frozen=True)
class Announced:
    movie: NormalizedMovie
    release_date: date


@dataclass
class UpcomingResult:
    chain: str
    movies: list[Announced] = field(default_factory=list)
    matched: int = 0
    removed: int = 0
    error: str | None = None
    error_type: str | None = None


def merge(
    raw: Sequence[RawUpcoming], today: date, log: FilteringBoundLogger | None = None
) -> list[Announced]:
    """The list cleaned: one entry per title, dates from today to two years ahead."""
    found: dict[str, Announced] = {}
    for item in raw:
        if not today <= item.release_date <= today + MAX_AHEAD:
            continue
        movie = normalize_movie(item.movie, log)
        movie = replace(
            movie,
            title=cap(strip_html(movie.title), TITLE_MAX),
            synopsis=cap(strip_html(movie.synopsis), SYNOPSIS_MAX) or None,
            # The date announced here is not the film's year, and the chains must agree on one
            # local key for a film TMDB does not have.
            release_date=None,
            year=None,
        )
        if not movie.title_key or not movie.title:
            continue
        seen = found.get(movie.title_key)
        if seen is None:
            found[movie.title_key] = Announced(movie, item.release_date)
            continue
        languages = tuple(dict.fromkeys((*seen.movie.languages, *movie.languages)))
        found[movie.title_key] = Announced(
            replace(seen.movie, languages=languages), min(seen.release_date, item.release_date)
        )
    return list(found.values())


def _store(
    db: DB,
    images: ImageStep | None,
    cinema: CinemaConfig,
    movies: Sequence[Announced],
    matches: dict[str, MatchResult],
    now: datetime,
) -> int:
    docs = []
    for entry in movies:
        key = entry.movie.title_key
        match = matches[key]
        stored, _ = upsert_movie(
            db, entry.movie, match, now, cinema.id, announced=entry.release_date
        )
        ends = datetime.combine(entry.release_date, time.max, tzinfo=PKT).astimezone(UTC)
        docs.append(
            {
                "_id": f"{cinema.chain}|{key}",
                "chain": cinema.chain,
                "movieId": stored.id,
                "releaseDate": entry.release_date.isoformat(),
                "languages": list(entry.movie.languages),
                "seenAt": now,
                "expireAt": ends.replace(microsecond=0) + KEEP_AFTER,
            }
        )
        # Posters from TMDB, or the cinema's own that the owner approved for a film TMDB does not
        # have (``poster_url``), like every movie's. The wide picture waits for showtimes.
        url = images.local_posters.get(match.local_key or "") if images is not None else None
        if images is not None and match.status == "unmatched" and url is not None:
            if not stored.poster_phone or images.rebuild:
                images.local_poster_for(
                    str(stored.id), url, stored.poster_key, now, has_phone=stored.poster_phone
                )
        elif (
            images is not None
            and match.status == "matched"
            and match.tmdb_id is not None
            and (not stored.poster_phone or match.details is not None)
        ):
            images.poster_for(
                str(stored.id),
                match.tmdb_id,
                match.poster_path,
                stored.poster_key,
                now,
                has_phone=stored.poster_phone,
            )
    repo.bulk_upsert(db, repo.ALIASES, alias_ops(db, matches, now))
    return repo.replace_upcoming(db, cinema.chain, docs)


def _run_chain(
    ctx: RunContext,
    cinema: CinemaConfig,
    matcher: Matcher,
    db: DB | None,
    images: ImageStep | None,
) -> UpcomingResult:
    adapter = cast(UpcomingAdapter, registry.get_adapter(cinema.adapter))
    movies = merge(adapter.list_upcoming(ctx, cinema), pkt_date(ctx.now), ctx.log)
    matches = {
        m.movie.title_key: matcher.match_upcoming(m.movie, m.release_date, cinema.id)
        for m in movies
    }
    result = UpcomingResult(
        cinema.chain, movies, matched=sum(m.status == "matched" for m in matches.values())
    )
    if db is not None and movies:
        result.removed = _store(db, images, cinema, movies, matches, ctx.now)
    ctx.log.info(
        "upcoming.done",
        phase="upcoming",
        movies=len(movies),
        matched=result.matched,
        removed=result.removed,
    )
    return result


def run_upcoming(
    http: ScraperHttpClient,
    cinemas: Sequence[CinemaConfig],
    *,
    matcher: Matcher,
    db: DB | None,
    images: ImageStep | None,
    now: datetime,
    clock: Callable[[], float],
    log: FilteringBoundLogger,
    debug_dir: Path | None = None,
) -> list[UpcomingResult]:
    """The coming-soon list of every chain among ``cinemas`` that publishes one."""
    results = []
    for cinema in cinemas:
        if cinema.upcoming_path is None:
            continue
        own = log.bind(job="full", cinemaId=cinema.id, step="upcoming")
        ctx = RunContext(
            http=http,
            job="full",
            now=now,
            log=own,
            budget=CinemaBudget(cinema.id, clock=clock),
            debug_dir=debug_dir,
        )
        try:
            results.append(_run_chain(ctx, cinema, matcher, db, images))
        except Exception as exc:  # one chain's list never stops the others, or the job
            name = type(exc).__name__
            own.warning("upcoming.failed", phase="upcoming", error=name)
            results.append(UpcomingResult(cinema.chain, error=f"{name}: {exc}", error_type=name))
    return results
