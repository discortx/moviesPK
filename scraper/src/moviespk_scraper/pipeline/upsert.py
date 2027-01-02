"""Upsert movies, showtimes and aliases for one cinema (plan §8.1, §8.4, §10.3 step 5).

Movies
* Identity: a ``matched`` movie by ``tmdbId``, anything else by ``localKey`` (slug of the
  normalized title + year). A local movie that later matches is upgraded in place (gains
  ``tmdbId``, keeps its ``_id``, ``slug`` and ``localKey``).
* ``_id``, ``slug``, ``localKey``, ``poster: null`` and ``createdAt`` are written on insert
  only, so URLs never change. Fields come from TMDB details when the match fetched them,
  otherwise from the cinema listing; a matched movie without fresh details keeps its
  TMDB-derived fields.
* A movie whose ``tmdbId`` changes (a corrected alias) is another film: it loses the old
  film's poster and backdrop, and without fresh details its ``tmdbRefreshedAt`` too, so the
  next run fetches the right film's data.

Showtimes
* ``_id`` = ``pipeline.ids.showtime_id`` (cinemaId | movieKey | startsAt | hall | format),
  where movieKey = tmdbId or localKey, so ids survive a movie being re-created.
* ``$set`` (never replace), so data from other jobs (seats) is kept; ``hall`` is removed
  when its canonical value is ``""``; ``status: active``, ``missCount: 0``, ``lastSeenAt``,
  ``expireAt = startsAt + 7 d``; denormalized ``cinema`` and ``movie`` blocks.
* ``bulk_write(ordered=False)``.

Re-linking (P2-04): a movie's key can change. It gains a ``tmdbId`` (a new alias or TMDB
match), or a new alias points its title at another movie. The showtimes keyed by the old
key are then moved to the new id (same fields, new ``_id`` and ``movieId``), so the next
run never leaves duplicates behind. A key change of one movie document moves its
showtimes at every cinema; an alias that points this cinema's title at another movie moves
only this cinema's showtimes, and only away from a movie that is not ``matched``.

Aliases: ``auto``/``pending`` aliases from new TMDB matches; never over a manual alias,
and a ``pending`` alias may become ``auto``.
"""

from __future__ import annotations

import hashlib
import re
import threading
import unicodedata
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

from bson import ObjectId
from pymongo import UpdateOne

from ..core.config import CinemaConfig
from ..db import repositories as repo
from ..db.client import DB, Document
from .ids import movie_key, showtime_id
from .match import MatchResult
from .normalize import NormalizedMovie, NormalizedShowtime, map_genres
from .seats import seats_field
from .validate import SYNOPSIS_MAX, TITLE_MAX, cap, strip_html

EXPIRE_AFTER = timedelta(days=7)
#: Cinemas run in parallel threads and share movies; find-then-insert must not race
#: (the unique ``localKey``/``tmdbId`` indexes would reject the second insert).
_MOVIE_LOCK = threading.Lock()
_SLUG_JUNK = re.compile(r"[^a-z0-9]+")


def slugify(text: str, *, fallback_seed: str) -> str:
    """ASCII slug; a title with no Latin letters (Urdu) gets ``movie-<hash8>``."""
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    slug = _SLUG_JUNK.sub("-", ascii_text.lower()).strip("-")[:70].strip("-")
    if slug:
        return slug
    return "movie-" + hashlib.sha256(fallback_seed.encode()).hexdigest()[:8]


def local_key_for(movie: NormalizedMovie) -> str:
    base = slugify(movie.title, fallback_seed=movie.title_key)
    return f"{base}-{movie.year}" if movie.year else base


@dataclass(frozen=True)
class StoredMovie:
    id: Any
    key: str  # movieKey for showtime ids
    slug: str
    title: str
    genres: list[str]
    runtime_min: int | None
    poster_key: str | None
    #: The stored poster has its w640 phone copy.
    poster_phone: bool = False
    backdrop_key: str | None = None
    #: True once the image step has looked for a backdrop (the field exists, maybe null).
    backdrop_checked: bool = False
    #: The stored backdrop has its w640 phone copy (audit F-007).
    backdrop_phone: bool = False


@dataclass(frozen=True)
class UpsertCounts:
    movies: int
    showtimes: int
    aliases: int
    showtime_ids: frozenset[str] = frozenset()
    #: Showtimes moved to a new id because their movie's key changed (P2-04).
    relinked: int = 0
    #: Stored movies by title key (for the image step).
    stored: dict[str, StoredMovie] = field(default_factory=dict)


def _cinema_fields(movie: NormalizedMovie) -> Document:
    fields: Document = {
        "title": movie.title,
        "genres": list(movie.genres),
        "languages": list(movie.languages),
        "rating": {"certification": movie.certification} if movie.certification else {},
    }
    for key, value in (
        ("originalTitle", movie.original_title),
        ("year", movie.year),
        ("synopsis", movie.synopsis),
        ("runtimeMin", movie.runtime_min),
        ("releaseDate", movie.release_date.isoformat() if movie.release_date else None),
    ):
        if value is not None:
            fields[key] = value
    return fields


def _tmdb_fields(match: MatchResult, movie: NormalizedMovie, now: datetime) -> Document:
    d = match.details
    assert d is not None
    fields: Document = {
        "title": cap(strip_html(d.title), TITLE_MAX) or movie.title,
        "genres": list(map_genres(d.genres)),
        "languages": list(movie.languages),
        "tmdbRefreshedAt": now,
    }
    for key, value in (
        ("originalTitle", cap(strip_html(d.original_title), TITLE_MAX) or None),
        ("year", d.release_date.year if d.release_date else movie.year),
        ("synopsis", cap(strip_html(d.overview), SYNOPSIS_MAX) or movie.synopsis),
        ("runtimeMin", d.runtime_min if d.runtime_min and 30 <= d.runtime_min <= 300 else None),
        ("releaseDate", d.release_date.isoformat() if d.release_date else None),
    ):
        if value is not None:
            fields[key] = value
    fields["rating"] = {"certification": movie.certification} if movie.certification else {}
    return fields


def _unique_slug(db: DB, base: str, existing_id: Any) -> str:
    slug, n = base, 2
    while repo.slug_taken(db, slug, except_id=existing_id):
        slug, n = f"{base}-{n}", n + 1
    return slug


def upsert_movie(
    db: DB,
    movie: NormalizedMovie,
    match: MatchResult,
    now: datetime,
    cinema_id: str,
    *,
    announced: date | None = None,
) -> tuple[StoredMovie, int]:
    """The stored movie and the number of showtimes re-linked to it. ``announced``: the movie
    has no showtimes yet, only this release date. A new one is stored as not showing; one that
    is already stored only gains what it lacks, so a cinema's own listing of it is never
    overwritten."""
    with _MOVIE_LOCK:
        return _upsert_movie(db, movie, match, now, cinema_id, announced)


def _same_film(db: DB, movie: NormalizedMovie, announced: date | None) -> Document | None:
    """The stored movie a listing continues although its key differs: an announcement has no
    year in its key ("saraab"), a listing with showtimes may ("saraab-2027"). Without this, a
    film TMDB does not have would get a second page, at another address, with its showtimes."""
    base = slugify(movie.title, fallback_seed=movie.title_key)
    if announced is not None:
        years = (announced.year, announced.year - 1)
        keys = [f"{base}-{year}" for year in years]
        return db[repo.MOVIES].find_one({"localKey": {"$in": keys}, "nowShowing": True})
    if movie.year is None:
        return None
    years_near = [str(movie.year + n) for n in (-1, 0, 1)]
    return db[repo.MOVIES].find_one(
        {"localKey": base, "announcedFor": {"$regex": f"^({'|'.join(years_near)})-"}}
    )


def _missing_fields(existing: Document, offered: Document) -> Document:
    """What an announcement adds to a stored movie: fields it has not, real genres in place
    of "other", and a title in normal letters in place of one in capitals."""
    added: Document = {}
    for key, value in offered.items():
        have = existing.get(key)
        if not value or value == ["other"]:
            continue
        shouted = key == "title" and str(have).isupper() and not str(value).isupper()
        if not have or have == ["other"] or shouted:
            added[key] = value
    return added


def relink_showtimes(
    db: DB,
    from_movie_id: Any,
    from_key: str,
    to_movie_id: Any,
    to_key: str,
    cinema_id: str | None = None,
) -> int:
    """Move the showtimes of ``from_movie_id`` that were keyed by ``from_key`` to the id
    built from ``to_key`` (all cinemas, or only ``cinema_id``). Returns how many moved."""
    if from_movie_id == to_movie_id and from_key == to_key:
        return 0
    query: Document = {"movieId": from_movie_id}
    if cinema_id is not None:
        query["cinemaId"] = cinema_id
    moved = 0
    for doc in list(db[repo.SHOWTIMES].find(query)):
        parts = (doc["startsAt"], doc.get("hall"), doc["format"])
        if doc["_id"] != showtime_id(doc["cinemaId"], from_key, *parts):
            continue  # keyed by something else: not this move's business
        new_id = showtime_id(doc["cinemaId"], to_key, *parts)
        if db[repo.SHOWTIMES].count_documents({"_id": new_id}, limit=1) == 0:
            db[repo.SHOWTIMES].insert_one({**doc, "_id": new_id, "movieId": to_movie_id})
        db[repo.SHOWTIMES].delete_one({"_id": doc["_id"]})
        moved += 1
    return moved


def _upsert_movie(
    db: DB,
    movie: NormalizedMovie,
    match: MatchResult,
    now: datetime,
    cinema_id: str,
    announced: date | None = None,
) -> tuple[StoredMovie, int]:
    tmdb_id = match.tmdb_id if match.status == "matched" else None
    natural_key = local_key_for(movie)
    local_key = match.local_key if match.via_alias and match.local_key else natural_key
    existing = repo.find_movie(db, tmdb_id=tmdb_id, local_key=local_key)
    if existing is None and not match.via_alias:
        existing = _same_film(db, movie, announced)
        if existing is not None and tmdb_id and existing.get("tmdbId") not in (None, tmdb_id):
            existing = None  # the same name, but TMDB says another film
    old_key = movie_key(existing.get("tmdbId"), existing["localKey"]) if existing else None

    if existing is not None:
        movie_id = existing["_id"]
        local_key = existing["localKey"]
        slug = existing["slug"]
    else:
        movie_id = ObjectId()
        local_key = _unique_slug(db, local_key, None)
        slug = local_key

    already_matched = existing is not None and existing.get("matchStatus") == "matched"
    status = match.status
    if match.details is not None:
        fields = _tmdb_fields(match, movie, now)
    elif already_matched:
        # Never downgrade: a matched movie keeps its TMDB fields and status when this run's
        # match is weaker (alias hit without details, TMDB down → provisional).
        fields, status = {}, "matched"
    elif announced is not None and existing is not None:
        fields = _missing_fields(existing, _cinema_fields(movie))
    else:
        fields = _cinema_fields(movie)
    fields.update({"matchStatus": status, "nowShowing": True, "updatedAt": now})
    if announced is not None:
        del fields["nowShowing"]
        if existing is not None:  # what its cinemas' own listings say is not for this list
            fields.pop("languages", None)
            fields.pop("rating", None)
    if tmdb_id is not None:
        fields["tmdbId"] = tmdb_id

    on_insert: Document = {"slug": slug, "localKey": local_key, "poster": None, "createdAt": now}
    if announced is not None:
        on_insert.update({"nowShowing": False, "announcedFor": announced.isoformat()})
    unset: list[str] = []
    old_tmdb_id = existing.get("tmdbId") if existing is not None else None
    if tmdb_id is not None and old_tmdb_id is not None and old_tmdb_id != tmdb_id:
        fields["poster"] = on_insert.pop("poster")  # one update may not name a path twice
        unset.append("backdrop")
        if match.details is None:
            unset.append("tmdbRefreshedAt")
    repo.upsert_movie(db, movie_id, fields, on_insert, unset)
    stored = db[repo.MOVIES].find_one(
        {"_id": movie_id},
        {"title": 1, "genres": 1, "runtimeMin": 1, "poster": 1, "backdrop": 1, "tmdbId": 1},
    )
    assert stored is not None
    key = movie_key(stored.get("tmdbId"), local_key)

    relinked = 0
    if old_key is not None and old_key != key:  # the document gained a tmdbId
        relinked += relink_showtimes(db, movie_id, old_key, movie_id, key)
    if natural_key != local_key or (existing is not None and existing["localKey"] != natural_key):
        # The title now resolves to another movie than its own local one (alias or TMDB).
        own = db[repo.MOVIES].find_one({"localKey": natural_key})
        if own is not None and own["_id"] != movie_id and own.get("matchStatus") != "matched":
            own_key = movie_key(own.get("tmdbId"), own["localKey"])
            relinked += relink_showtimes(db, own["_id"], own_key, movie_id, key, cinema_id)

    poster = stored.get("poster") or {}
    backdrop = stored.get("backdrop") or {}
    return StoredMovie(
        id=movie_id,
        key=key,
        slug=slug,
        title=stored["title"],
        genres=list(stored.get("genres") or []),
        runtime_min=stored.get("runtimeMin"),
        poster_key=poster.get("key") if isinstance(poster, dict) else None,
        poster_phone=isinstance(poster, dict) and poster.get("phone") is True,
        backdrop_key=backdrop.get("key") if isinstance(backdrop, dict) else None,
        backdrop_checked="backdrop" in stored,
        backdrop_phone=isinstance(backdrop, dict) and backdrop.get("phone") is True,
    ), relinked


def showtime_update(
    cinema: CinemaConfig, movie: StoredMovie, show: NormalizedShowtime, now: datetime
) -> tuple[str, UpdateOne]:
    """The showtime's id and its upsert."""
    sid = showtime_id(cinema.id, movie.key, show.starts_at, show.hall, show.format)
    movie_block: Document = {
        "title": movie.title,
        "slug": movie.slug,
        "posterKey": movie.poster_key,
        "genres": movie.genres,
    }
    if movie.runtime_min:
        movie_block["runtimeMin"] = movie.runtime_min
    fields: Document = {
        "cinemaId": cinema.id,
        "movieId": movie.id,
        "startsAt": show.starts_at,
        "format": show.format,
        "language": show.language,
        "status": "active",
        "missCount": 0,
        "lastSeenAt": now,
        "cinema": {"name": cinema.name, "city": cinema.city},
        "movie": movie_block,
        "expireAt": show.starts_at + EXPIRE_AFTER,
        "updatedAt": now,
        # P2-02: from the count published with the listing, for seat-enabled cinemas only;
        # every other show is "unknown" (so turning seats off clears them).
        "seats": seats_field(cinema.publishes_seat_counts, show.seats_available, now),
    }
    unset: dict[str, str] = {}
    optional: tuple[tuple[str, Any], ...] = (
        ("hall", show.hall or None),
        ("bookingUrl", show.booking_url),
        (
            "endsAt",
            show.starts_at + timedelta(minutes=movie.runtime_min) if movie.runtime_min else None,
        ),
    )
    for key, value in optional:
        if value is not None:
            fields[key] = value
        else:
            unset[key] = ""
    update: Document = {"$set": fields}
    if unset:
        update["$unset"] = unset
    return sid, UpdateOne({"_id": sid}, update, upsert=True)


def alias_ops(db: DB, matches: dict[str, MatchResult], now: datetime) -> list[UpdateOne]:
    existing = {d["_id"]: d.get("source") for d in repo.load_aliases(db)}
    ops = []
    for key, match in matches.items():
        source = match.new_alias_source
        if source is None or match.tmdb_id is None:
            continue
        current = existing.get(repo.alias_id(key, None))
        if current == "manual" or current == source or (current == "auto" and source == "pending"):
            continue
        ops.append(
            repo.alias_op(
                key,
                movie_key=str(match.tmdb_id),
                source=source,
                confidence=match.score,
                cinema_id=None,
                now=now,
            )
        )
    return ops


def upsert_cinema(
    db: DB,
    cinema: CinemaConfig,
    movies: Sequence[NormalizedMovie],
    showtimes: Sequence[NormalizedShowtime],
    matches: dict[str, MatchResult],
    now: datetime,
) -> UpsertCounts:
    """Write one cinema's validated, matched rows. Idempotent for the same input and now."""
    by_key = {m.title_key: m for m in movies}
    stored: dict[str, StoredMovie] = {}
    relinked = 0
    for key, match in sorted(matches.items()):
        movie = by_key.get(key)
        if movie is None:
            show = next(s for s in showtimes if s.title_key == key)
            movie = NormalizedMovie(
                title=show.movie_title,
                title_key=key,
                local_key=show.movie_local_key,
                original_title=None,
                runtime_min=None,
                genres=(),
                languages=(show.language,),
                synopsis=None,
                release_date=None,
                year=None,
                certification=None,
            )
        stored[key], moved = upsert_movie(db, movie, match, now, cinema.id)
        relinked += moved

    built = [
        showtime_update(cinema, stored[s.title_key], s, now)
        for s in showtimes
        if s.title_key in stored
    ]
    ops = [op for _, op in built]
    repo.bulk_upsert(db, repo.SHOWTIMES, ops)

    latest: dict[Any, datetime] = {}
    for s in showtimes:
        if s.title_key in stored:
            mid = stored[s.title_key].id
            latest[mid] = max(latest.get(mid, s.starts_at), s.starts_at)
    repo.raise_last_showing(db, latest)

    aliases = alias_ops(db, matches, now)
    repo.bulk_upsert(db, repo.ALIASES, aliases)
    return UpsertCounts(
        movies=len(stored),
        showtimes=len(ops),
        aliases=len(aliases),
        showtime_ids=frozenset(sid for sid, _ in built),
        stored=stored,
        relinked=relinked,
    )
