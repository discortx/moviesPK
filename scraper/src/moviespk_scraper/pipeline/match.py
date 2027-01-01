"""Movie matching against TMDB (plan §10.4, P1-09).

1. Key = :func:`title_key` of the normalized title.
2. Aliases first, with no TMDB call: manual entries from ``aliases.yml`` (a cinema-specific
   entry beats a global one), then aliases from the database (``auto``/``pending``).
3. Otherwise one ``search/movie`` per unique key per run (``year`` if known, ``region=PK``).
   Candidates are scored with ``rapidfuzz.fuzz.token_set_ratio`` against the title and the
   original title, +5 when the year matches. The best candidate's details are fetched when
   it could match (≥ 70); minus 10 when its runtime differs from the cinema's by more than 15 min.
4. ≥ 90 → ``matched`` (alias ``auto``; details and poster path for the image step).
5. 70-89 → ``provisional`` (alias ``pending``; listed in the digest).
6. < 70 or no result → ``unmatched`` (local movie; listed in the digest).
7. TMDB failure → ``provisional``, nothing cached, retried next run; never a crash.
8. Refresh (§10.4 step 8): a title matched through an alias makes no search, but when its
   film's stored TMDB data is 7 days old or more (one day while the film has no poster or no
   backdrop, so art added to TMDB later shows soon), or no stored movie has that ``tmdbId`` yet
   (a corrected alias, a film showing again after the purge), its details are fetched, at
   most once per film per run. A failure is not retried in the run, and the movie keeps
   what it has (it is never downgraded).
9. A film that is only announced (coming soon) goes through ``match_upcoming`` instead.
"""

from __future__ import annotations

import threading
import unicodedata
from collections.abc import Callable, Collection, Iterable, Mapping
from dataclasses import dataclass, field, replace
from datetime import date, datetime, timedelta
from typing import Any

from rapidfuzz import fuzz
from structlog.typing import FilteringBoundLogger

from ..core.config import AliasConfig
from ..core.logging import get_logger
from ..models.vocab import AliasSource, MatchStatus
from ..services.tmdb import TmdbCandidate, TmdbClient, TmdbError, TmdbMovie
from .normalize import NormalizedMovie, title_key

MATCHED_MIN = 90
PROVISIONAL_MIN = 70
YEAR_BONUS = 5
RUNTIME_PENALTY = 10
RUNTIME_TOLERANCE_MIN = 15
REFRESH_EVERY = timedelta(days=7)
#: For a film that lacks a poster or a backdrop.
MISSING_ART_REFRESH_EVERY = timedelta(days=1)
#: How far a film's TMDB release may be from the date a cinema announces for it: films reach
#: Pakistan up to a year and a half late, and TMDB's date can still be a later guess.
RELEASED_BEFORE = timedelta(days=550)
RELEASED_AFTER = timedelta(days=200)
#: The same when the two titles are not equal ("The Doll: Ghawiah", "The Doll").
OTHER_TITLE_WITHIN = timedelta(days=60)


@dataclass(frozen=True)
class Alias:
    """One alias: a normalized title that points at a movie key."""

    key: str  # title_key of the alias
    source: AliasSource
    tmdb_id: int | None = None
    local_key: str | None = None
    cinema_id: str | None = None

    @classmethod
    def from_document(cls, doc: dict[str, Any]) -> Alias:
        """A ``movie_aliases`` document (``_id`` = alias or ``alias|cinemaId``)."""
        key = str(doc["_id"]).split("|", 1)[0]
        movie_key = str(doc.get("movieKey", ""))
        source: AliasSource = doc.get("source", "pending")
        return cls(
            key=key,
            source=source,
            tmdb_id=int(movie_key) if movie_key.isdigit() else None,
            local_key=None if movie_key.isdigit() else movie_key or None,
            cinema_id=doc.get("cinemaId"),
        )

    @classmethod
    def from_config(cls, entry: AliasConfig) -> Alias:
        return cls(
            key=title_key(entry.alias),
            source="manual",
            tmdb_id=entry.tmdb_id,
            local_key=entry.local_key,
            cinema_id=entry.cinema_id,
        )


@dataclass(frozen=True)
class MatchResult:
    status: MatchStatus
    key: str
    tmdb_id: int | None = None
    local_key: str | None = None
    score: float | None = None
    details: TmdbMovie | None = None
    #: The alias the upsert step should record (``None`` = leave aliases as they are).
    new_alias_source: AliasSource | None = None
    via_alias: AliasSource | None = None
    tmdb_failed: bool = False

    @property
    def poster_path(self) -> str | None:
        """For the image step only (P1-23); never stored."""
        return self.details.poster_path if self.details else None


class AliasTable:
    """Manual (YAML) aliases first, then database aliases; cinema-specific before global."""

    def __init__(self, manual: Iterable[Alias] = (), stored: Iterable[Alias] = ()) -> None:
        self._entries: dict[tuple[str, str | None], Alias] = {}
        for alias in stored:  # inserted first so manual entries overwrite them
            self._entries[(alias.key, alias.cinema_id)] = alias
        for alias in manual:
            self._entries[(alias.key, alias.cinema_id)] = alias

    def find(self, key: str, cinema_id: str | None) -> Alias | None:
        hits = [self._entries.get((key, cinema_id)), self._entries.get((key, None))]
        manual = [a for a in hits if a is not None and a.source == "manual"]
        if manual:
            return manual[0]
        return next((a for a in hits if a is not None), None)


#: Letters that plain decomposition does not fold (Turkish dotless i).
_EXTRA_FOLD = str.maketrans({chr(0x131): "i", "ø": "o", "ß": "ss", "đ": "d", "ł": "l"})


def fold_accents(key: str) -> str:
    """For comparing titles only: a Turkish dotless-i spelling and ``belkis``, ``"şehir"``
    and ``"sehir"`` compare equal. Latin accents are dropped; other scripts (Urdu) are
    kept. Stored keys are not folded."""
    decomposed = unicodedata.normalize("NFKD", key.translate(_EXTRA_FOLD))
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def score_candidate(movie: NormalizedMovie, candidate: TmdbCandidate) -> float:
    titles = [candidate.title] + ([candidate.original_title] if candidate.original_title else [])
    ours = fold_accents(movie.title_key)
    base = max(fuzz.token_set_ratio(ours, fold_accents(title_key(t))) for t in titles)
    if movie.year and candidate.year == movie.year:
        base += YEAR_BONUS
    return min(base, 100.0)


def upcoming_rank(
    movie: NormalizedMovie, candidate: TmdbCandidate, announced: date
) -> tuple[bool, float, int] | None:
    """How well a candidate fits a film announced for ``announced`` (higher is better), or
    ``None`` when it may be another film. A film is announced by little more than its name,
    and a short one ("Bunker", "Remain") belongs to many older films, so the release date has
    to fit too. A doubtful match is no match: no poster is better than another film's."""
    score = score_candidate(movie, candidate)
    if score < MATCHED_MIN:
        return None
    titles = (candidate.title, candidate.original_title or candidate.title)
    ours = fold_accents(movie.title_key)
    same = any(fold_accents(title_key(t)) == ours for t in titles)
    if candidate.release_date is None:  # announced on TMDB too, without a date
        return (same, score, -RELEASED_BEFORE.days) if same else None
    late = announced - candidate.release_date
    fits = -RELEASED_AFTER <= late <= RELEASED_BEFORE if same else abs(late) <= OTHER_TITLE_WITHIN
    return (same, score, -abs(late.days)) if fits else None


def needs_refresh(
    refreshed_at: datetime | None, now: datetime, every: timedelta = REFRESH_EVERY
) -> bool:
    """Matched, now-showing movies are refreshed from TMDB at least every 7 days."""
    return refreshed_at is None or now - refreshed_at >= every


def refresh_schedule(
    refreshed: Mapping[int, datetime | None],
    now: datetime,
    missing_art: Collection[int] = frozenset(),
) -> Callable[[int], bool]:
    """``tmdbId → due``, from the stored movies' ``tmdbRefreshedAt`` by ``tmdbId``. A film no
    stored movie has is due: its TMDB data was never fetched for this ``tmdbId``. The films in
    ``missing_art`` are due after a day."""

    def due(tmdb_id: int) -> bool:
        every = MISSING_ART_REFRESH_EVERY if tmdb_id in missing_art else REFRESH_EVERY
        return needs_refresh(refreshed.get(tmdb_id), now, every)

    return due


@dataclass
class Matcher:
    """One per run. Thread-safe; at most one TMDB search per unique title key per run."""

    tmdb: TmdbClient | None
    aliases: AliasTable = field(default_factory=AliasTable)
    log: FilteringBoundLogger = field(default_factory=get_logger)
    #: Whether a film's stored TMDB data is due a refresh (``refresh_schedule``); ``None``
    #: (no database) never refreshes.
    refresh_due: Callable[[int], bool] | None = None
    _cache: dict[str, MatchResult] = field(default_factory=dict)
    #: Details fetched for a refresh this run, by ``tmdbId`` (``None``: TMDB failed).
    _refreshed: dict[int, TmdbMovie | None] = field(default_factory=dict)
    _locks: dict[str, threading.Lock] = field(default_factory=dict)
    _guard: threading.Lock = field(default_factory=threading.Lock)

    def match(self, movie: NormalizedMovie, cinema_id: str | None = None) -> MatchResult:
        key = movie.title_key
        alias = self.aliases.find(key, cinema_id)
        if alias is not None:
            result = self._from_alias(key, alias, movie)
            if result.status == "matched" and result.tmdb_id is not None:
                details = self._refresh(result.tmdb_id)
                if details is not None:
                    result = replace(result, details=details)
            return result
        with self._guard:
            lock = self._locks.setdefault(key, threading.Lock())
        with lock:
            cached = self._cache.get(key)
            if cached is not None:
                return cached
            result = self._search(movie)
            if not result.tmdb_failed:  # failures are retried next run, not cached
                self._cache[key] = result
            return result

    def match_upcoming(
        self, movie: NormalizedMovie, announced: date, cinema_id: str | None = None
    ) -> MatchResult:
        """Match a film that is announced but has no showtimes yet: aliases first, as in
        :meth:`match`, then a search that only accepts a film released around that date
        (:func:`upcoming_rank`). The result is ``matched`` or ``unmatched``."""
        key = movie.title_key
        if self.aliases.find(key, cinema_id) is not None:
            return self.match(movie, cinema_id)
        with self._guard:
            lock = self._locks.setdefault(f"upcoming:{key}", threading.Lock())
        with lock:
            cached = self._cache.get(f"upcoming:{key}") or self._cache.get(key)
            if cached is not None:
                return cached
            result = self._search_upcoming(movie, announced)
            if not result.tmdb_failed:
                self._cache[f"upcoming:{key}"] = result
            return result

    def _search_upcoming(self, movie: NormalizedMovie, announced: date) -> MatchResult:
        key = movie.title_key
        unmatched = MatchResult("unmatched", key, local_key=movie.local_key)
        if self.tmdb is None:
            return unmatched
        try:
            # By year first: a plain search lists the best-known films of that name. A film of
            # exactly this name ends the search; "Bunker Hill" waits for a possible "Bunker".
            ranked: list[tuple[tuple[bool, float, int], TmdbCandidate]] = []
            for year in (announced.year, announced.year - 1, None):
                for candidate in self.tmdb.search_movie(movie.title, year=year):
                    rank = upcoming_rank(movie, candidate, announced)
                    if rank is not None:
                        ranked.append((rank, candidate))
                if any(rank[0] for rank, _ in ranked):
                    break
            if ranked:
                (_, score, _), best = max(ranked, key=lambda r: r[0])
                return MatchResult(
                    "matched",
                    key,
                    tmdb_id=best.tmdb_id,
                    score=score,
                    details=self.tmdb.movie_details(best.tmdb_id),
                    new_alias_source="auto",
                )
        except TmdbError as exc:
            self.log.warning("match.tmdb_failed", title=movie.title, error=str(exc))
            return replace(unmatched, tmdb_failed=True)
        return unmatched

    def _refresh(self, tmdb_id: int) -> TmdbMovie | None:
        """The film's details when its stored TMDB data is due, else ``None``."""
        if self.tmdb is None or self.refresh_due is None or not self.refresh_due(tmdb_id):
            return None
        with self._guard:
            lock = self._locks.setdefault(f"tmdb:{tmdb_id}", threading.Lock())
        with lock:
            if tmdb_id not in self._refreshed:
                try:
                    self._refreshed[tmdb_id] = self.tmdb.movie_details(tmdb_id)
                    self.log.info("match.refreshed", tmdbId=tmdb_id)
                except TmdbError as exc:
                    self.log.warning("match.refresh_failed", tmdbId=tmdb_id, error=str(exc))
                    self._refreshed[tmdb_id] = None
            return self._refreshed[tmdb_id]

    def _from_alias(self, key: str, alias: Alias, movie: NormalizedMovie) -> MatchResult:
        if alias.tmdb_id is not None:
            status: MatchStatus = "provisional" if alias.source == "pending" else "matched"
            return MatchResult(status, key, tmdb_id=alias.tmdb_id, via_alias=alias.source)
        return MatchResult(
            "unmatched", key, local_key=alias.local_key or movie.local_key, via_alias=alias.source
        )

    def _search(self, movie: NormalizedMovie) -> MatchResult:
        key = movie.title_key
        if self.tmdb is None:
            return MatchResult("unmatched", key, local_key=movie.local_key)
        try:
            candidates = self.tmdb.search_movie(movie.title, year=movie.year)
            if not candidates:
                return MatchResult("unmatched", key, local_key=movie.local_key, score=0.0)
            best = max(candidates, key=lambda c: score_candidate(movie, c))
            score = score_candidate(movie, best)
            details = None
            if score >= PROVISIONAL_MIN:
                details = self.tmdb.movie_details(best.tmdb_id)
                if (
                    movie.runtime_min
                    and details.runtime_min
                    and abs(movie.runtime_min - details.runtime_min) > RUNTIME_TOLERANCE_MIN
                ):
                    score -= RUNTIME_PENALTY
        except TmdbError as exc:
            self.log.warning("match.tmdb_failed", title=movie.title, error=str(exc))
            return MatchResult("provisional", key, local_key=movie.local_key, tmdb_failed=True)

        if score >= MATCHED_MIN:
            return MatchResult(
                "matched",
                key,
                tmdb_id=best.tmdb_id,
                score=score,
                details=details,
                new_alias_source="auto",
            )
        if score >= PROVISIONAL_MIN:
            return MatchResult(
                "provisional",
                key,
                tmdb_id=best.tmdb_id,
                local_key=movie.local_key,
                score=score,
                details=details,
                new_alias_source="pending",
            )
        return MatchResult("unmatched", key, local_key=movie.local_key, score=score)
