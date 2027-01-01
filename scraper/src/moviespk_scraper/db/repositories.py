"""Collection access (plan §8.1, §8.4, P1-10). Writes are idempotent upserts by
deterministic id; nothing here deletes documents, except ``replace_upcoming``."""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from datetime import UTC, datetime
from typing import Any

from pymongo import UpdateOne
from pymongo.results import BulkWriteResult

from ..models.vocab import AliasSource
from .client import DB, Document

CINEMAS = "cinemas"
MOVIES = "movies"
SHOWTIMES = "showtimes"
ALIASES = "movie_aliases"
SCRAPE_RUNS = "scrape_runs"
#: Movies the chains have announced, one document per chain and title (pipeline/upcoming.py).
UPCOMING = "upcoming"


def bulk_upsert(db: DB, collection: str, ops: Sequence[UpdateOne]) -> BulkWriteResult | None:
    """Unordered bulk write; one failing document does not stop the others (§8.4)."""
    if not ops:
        return None
    return db[collection].bulk_write(list(ops), ordered=False)


# --- cinemas ------------------------------------------------------------------------------


def cinema_ids(db: DB) -> set[str]:
    return {str(d["_id"]) for d in db[CINEMAS].find({}, {"_id": 1})}


def disable_cinemas(db: DB, ids: Iterable[str], now: datetime) -> int:
    ids = list(ids)
    if not ids:
        return 0
    result = db[CINEMAS].update_many(
        {"_id": {"$in": ids}, "enabled": {"$ne": False}},
        {"$set": {"enabled": False, "updatedAt": now}},
    )
    return int(result.modified_count)


# --- movies --------------------------------------------------------------------------------


def find_movie(
    db: DB, *, tmdb_id: int | None = None, local_key: str | None = None
) -> Document | None:
    if tmdb_id is not None:
        found = db[MOVIES].find_one({"tmdbId": tmdb_id})
        if found is not None:
            return found
    if local_key is not None:
        return db[MOVIES].find_one({"localKey": local_key})
    return None


def slug_taken(db: DB, slug: str, *, except_id: Any = None) -> bool:
    query: Document = {"$or": [{"slug": slug}, {"localKey": slug}]}
    if except_id is not None:
        query["_id"] = {"$ne": except_id}
    return db[MOVIES].count_documents(query, limit=1) > 0


def upsert_movie(
    db: DB, movie_id: Any, set_fields: Document, on_insert: Document, unset: Sequence[str] = ()
) -> None:
    update: Document = {"$set": set_fields, "$setOnInsert": on_insert}
    if unset:
        update["$unset"] = dict.fromkeys(unset, "")
    db[MOVIES].update_one({"_id": movie_id}, update, upsert=True)


def raise_last_showing(db: DB, latest: dict[Any, datetime]) -> None:
    """``lastShowingAt`` only moves forward (``$max``)."""
    ops = [
        UpdateOne({"_id": mid}, {"$max": {"lastShowingAt": when}}) for mid, when in latest.items()
    ]
    bulk_upsert(db, MOVIES, ops)


# --- coming soon ---------------------------------------------------------------------------


def replace_upcoming(db: DB, chain: str, docs: Sequence[Document]) -> int:
    """Store the chain's whole coming-soon list; what it no longer lists goes. Returns how
    many entries went."""
    bulk_upsert(
        db, UPCOMING, [UpdateOne({"_id": d["_id"]}, {"$set": d}, upsert=True) for d in docs]
    )
    gone = db[UPCOMING].delete_many({"chain": chain, "_id": {"$nin": [d["_id"] for d in docs]}})
    return int(gone.deleted_count)


def upcoming_movie_ids(db: DB) -> list[Any]:
    """The movies some chain still announces (the TMDB purge leaves these alone)."""
    return list(db[UPCOMING].distinct("movieId"))


# --- aliases -------------------------------------------------------------------------------


def load_aliases(db: DB) -> list[Document]:
    return list(db[ALIASES].find({}))


def tmdb_refresh_times(db: DB) -> dict[int, datetime | None]:
    """``tmdbRefreshedAt`` of every stored movie with a ``tmdbId`` (§10.4 step 8)."""
    times: dict[int, datetime | None] = {}
    for doc in db[MOVIES].find({"tmdbId": {"$exists": True}}, {"tmdbId": 1, "tmdbRefreshedAt": 1}):
        value = doc.get("tmdbRefreshedAt")
        if isinstance(value, datetime) and value.tzinfo is None:
            value = value.replace(tzinfo=UTC)  # pymongo returns naive UTC by default
        times[int(doc["tmdbId"])] = value if isinstance(value, datetime) else None
    return times


def tmdb_ids_missing_art(db: DB) -> frozenset[int]:
    """The ``tmdbId`` of every stored movie without a poster or without a backdrop (null, or
    not checked yet): these are refreshed daily (§10.4 step 8)."""
    query: Document = {
        "tmdbId": {"$exists": True},
        "$or": [{"poster": None}, {"backdrop": None}],  # null or absent
    }
    return frozenset(int(doc["tmdbId"]) for doc in db[MOVIES].find(query, {"tmdbId": 1}))


def alias_id(alias: str, cinema_id: str | None) -> str:
    """``_id`` is the normalized alias; a cinema-specific alias is ``alias|cinemaId``."""
    return f"{alias}|{cinema_id}" if cinema_id else alias


def alias_op(
    alias: str,
    *,
    movie_key: str,
    source: AliasSource,
    confidence: float | None,
    cinema_id: str | None,
    now: datetime,
) -> UpdateOne:
    doc: Document = {"movieKey": movie_key, "source": source}
    if confidence is not None:
        doc["confidence"] = round(confidence, 1)
    if cinema_id:
        doc["cinemaId"] = cinema_id
    return UpdateOne(
        {"_id": alias_id(alias, cinema_id)},
        {"$set": doc, "$setOnInsert": {"createdAt": now}},
        upsert=True,
    )


# --- scrape runs ---------------------------------------------------------------------------


#: An ``ok`` ``full`` run with no showtimes found nothing listed and nothing upcoming (§8.4):
#: it wrote nothing and proves nothing, so it counts neither for the median nor as a success.
LISTED_SHOWS = {"counts.showtimes": {"$gt": 0}}


def recent_ok_showtime_counts(db: DB, cinema_id: str, limit: int) -> list[int]:
    """Showtime counts of the cinema's latest ``ok`` ``full`` runs that listed shows, newest
    first."""
    cursor = (
        db[SCRAPE_RUNS]
        .find(
            {"cinemaId": cinema_id, "job": "full", "status": "ok", **LISTED_SHOWS},
            {"counts.showtimes": 1},
        )
        .sort("startedAt", -1)
        .limit(limit)
    )
    return [int(d["counts"]["showtimes"]) for d in cursor if "counts" in d]


def upcoming_showtime_count(db: DB, cinema_id: str, now: datetime) -> int:
    """The cinema's active showtimes that have not started yet (the run guards, §8.4)."""
    return int(
        db[SHOWTIMES].count_documents(
            {"cinemaId": cinema_id, "status": "active", "startsAt": {"$gte": now}}
        )
    )


def recent_image_failures(db: DB, cinema_id: str, limit: int = 2) -> list[int]:
    """``counts.imagesFailed`` of the cinema's latest ``full`` runs, newest first."""
    cursor = (
        db[SCRAPE_RUNS]
        .find({"cinemaId": cinema_id, "job": "full"}, {"counts.imagesFailed": 1})
        .sort("startedAt", -1)
        .limit(limit)
    )
    return [int((d.get("counts") or {}).get("imagesFailed", 0)) for d in cursor]


def status_streak(db: DB, cinema_id: str, job: str, status: str, limit: int = 20) -> int:
    """How many of the cinema's latest ``job`` runs in a row have ``status``."""
    cursor = (
        db[SCRAPE_RUNS]
        .find({"cinemaId": cinema_id, "job": job}, {"status": 1})
        .sort("startedAt", -1)
        .limit(limit)
    )
    streak = 0
    for doc in cursor:
        if doc.get("status") != status:
            break
        streak += 1
    return streak


def last_success_at(db: DB, cinema_id: str, job: str) -> datetime | None:
    """``finishedAt`` of the cinema's latest ``ok``/``partial`` run of ``job`` (30-day TTL).

    For ``full``, only a run that listed shows: one that found nothing is not a success."""
    query: Document = {"cinemaId": cinema_id, "job": job, "status": {"$in": ["ok", "partial"]}}
    if job == "full":
        query.update(LISTED_SHOWS)
    doc = db[SCRAPE_RUNS].find_one(
        query,
        {"finishedAt": 1},
        sort=[("finishedAt", -1)],
    )
    value = (doc or {}).get("finishedAt")
    if isinstance(value, datetime) and value.tzinfo is None:
        value = value.replace(tzinfo=UTC)  # pymongo returns naive UTC by default
    return value if isinstance(value, datetime) else None


def storage_bytes(db: DB) -> int:
    """Data + indexes of the database (what the Atlas free-tier 512 MB limit counts)."""
    stats = db.command("dbStats")
    return int(stats.get("dataSize", 0)) + int(stats.get("indexSize", 0))


def new_unresolved_movies(db: DB, since: datetime) -> list[Document]:
    """Provisional and unmatched movies created since ``since``, by title."""
    cursor = (
        db[MOVIES]
        .find(
            {"matchStatus": {"$in": ["provisional", "unmatched"]}, "createdAt": {"$gte": since}},
            {"title": 1, "slug": 1, "matchStatus": 1},
        )
        .sort("title", 1)
    )
    return list(cursor)
