"""A movie's art when its film changes, and which films lack art (mongomock: no MongoDB)."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import mongomock
import pytest

from moviespk_scraper.db import repositories as repo
from moviespk_scraper.pipeline.match import MatchResult
from moviespk_scraper.pipeline.normalize import NormalizedMovie
from moviespk_scraper.pipeline.upsert import upsert_movie
from moviespk_scraper.services.tmdb import TmdbMovie

NOW = datetime(2026, 12, 30, 12, 0, tzinfo=UTC)
POSTER = {"key": "movies/x/poster-1", "width": 780, "height": 1170}
BACKDROP = {"key": "movies/x/backdrop-1", "width": 1920, "height": 1080, "phone": True}
FILM = NormalizedMovie(
    "Finale", "finale", "finale", None, None, (), (), None, None, None, None
)  # fmt: skip


@pytest.fixture
def db() -> Any:
    database = mongomock.MongoClient().db
    database.movies.insert_one(
        {
            "slug": "finale",
            "localKey": "finale",
            "title": "Finale",
            "matchStatus": "matched",
            "tmdbId": 1,
            "tmdbRefreshedAt": NOW,
            "poster": POSTER,
            "backdrop": BACKDROP,
        }
    )
    return database


def details(tmdb_id: int) -> TmdbMovie:
    return TmdbMovie(tmdb_id, "The Right Film", None, None, 100, (), None, None)


@pytest.mark.parametrize("fetched", [True, False])
def test_another_film_loses_the_old_films_art(db: Any, fetched: bool) -> None:
    match = MatchResult("matched", "finale", 2, details=details(2) if fetched else None)
    movie, _ = upsert_movie(db, FILM, match, NOW, "c")
    stored = db.movies.find_one({"tmdbId": 2})
    assert db.movies.count_documents({}) == 1 and stored["slug"] == "finale"
    assert stored["poster"] is None and "backdrop" not in stored
    # What the image step is told: nothing stored, nothing checked.
    assert (movie.poster_key, movie.backdrop_key, movie.backdrop_checked) == (None, None, False)
    # Without the right film's data, it is due on the next run.
    assert ("tmdbRefreshedAt" in stored) is fetched
    assert repo.tmdb_ids_missing_art(db) == {2}


@pytest.mark.parametrize(
    "match",
    [
        MatchResult("matched", "finale", 1),  # the alias alone
        MatchResult("matched", "finale", 1, details=details(1)),  # refreshed
        MatchResult("provisional", "finale", tmdb_failed=True),  # TMDB down
        MatchResult("unmatched", "finale"),
    ],
)
def test_the_same_film_keeps_its_art(db: Any, match: MatchResult) -> None:
    upsert_movie(db, FILM, match, NOW, "c")
    stored = db.movies.find_one({"tmdbId": 1})
    assert stored["poster"] == POSTER and stored["backdrop"] == BACKDROP
    assert "tmdbRefreshedAt" in stored


def test_a_film_that_gains_its_tmdb_id_keeps_an_approved_poster(db: Any) -> None:
    db.movies.update_one({}, {"$unset": {"tmdbId": "", "backdrop": ""}})
    upsert_movie(db, FILM, MatchResult("matched", "finale", 2, details=details(2)), NOW, "c")
    assert db.movies.find_one({"tmdbId": 2})["poster"] == POSTER


def test_films_missing_art(db: Any) -> None:
    db.movies.insert_many(
        [
            {"tmdbId": 2, "poster": None, "backdrop": BACKDROP},
            {"tmdbId": 3, "poster": POSTER, "backdrop": None},  # checked: none
            {"tmdbId": 4, "poster": POSTER},  # not checked yet
            {"poster": None},  # not a TMDB film
        ]
    )
    assert repo.tmdb_ids_missing_art(db) == {2, 3, 4}
