"""Coming soon against MongoDB (design.md M34): what one chain's list stores and removes."""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

import pytest

from moviespk_scraper.adapters.base import RawMovie
from moviespk_scraper.core.config import load_config
from moviespk_scraper.db.client import DB
from moviespk_scraper.pipeline.match import Alias, AliasTable, Matcher, MatchResult
from moviespk_scraper.pipeline.normalize import NormalizedMovie, normalize_movie
from moviespk_scraper.pipeline.upcoming import Announced, _store
from moviespk_scraper.pipeline.upsert import upsert_movie

pytestmark = pytest.mark.integration

NOW = datetime(2027, 1, 1, 12, tzinfo=UTC)


def announced(title: str, day: date, *languages: str) -> Announced:
    return Announced(normalize_movie(RawMovie(title=title, languages=languages)), day)


def store(db: DB, cinema_id: str, *movies: Announced) -> int:
    matches = {
        m.movie.title_key: MatchResult("unmatched", m.movie.title_key, local_key=m.movie.local_key)
        for m in movies
    }
    return _store(db, None, load_config().cinema(cinema_id), movies, matches, NOW)


def test_list_is_stored_replaced_and_kept_apart_per_chain(db: DB) -> None:
    saraab = announced("Saraab (Pakistani)", date(2027, 1, 8), "Urdu")
    bunker = announced("Bunker", date(2027, 1, 22), "English")
    assert store(db, "nueplex-dha-karachi", saraab, bunker) == 0
    assert store(db, "cue-gulberg-lahore", bunker) == 0

    movie = db.movies.find_one({"title": "Saraab"})
    assert movie is not None
    assert movie["nowShowing"] is False and movie["slug"] == "saraab"
    assert "lastShowingAt" not in movie
    doc = db.upcoming.find_one({"_id": "nueplex|saraab"})
    assert doc is not None
    assert (doc["movieId"], doc["releaseDate"]) == (movie["_id"], "2027-01-08")
    assert doc["languages"] == ["ur"]
    assert doc["expireAt"].replace(tzinfo=UTC) == datetime(2027, 1, 15, 18, 59, 59, tzinfo=UTC)
    assert db.movies.count_documents({}) == 2  # both chains share Bunker

    later = Announced(bunker.movie, date(2027, 1, 29))
    assert store(db, "nueplex-dha-karachi", later) == 1  # Saraab is off the list
    assert sorted(d["_id"] for d in db.upcoming.find()) == ["cue|bunker", "nueplex|bunker"]
    moved = db.upcoming.find_one({"_id": "nueplex|bunker"})
    assert moved is not None and moved["releaseDate"] == "2027-01-29"
    assert db.movies.count_documents({}) == 2


def test_an_announcement_never_changes_a_showing_movie(db: DB) -> None:
    showing = normalize_movie(RawMovie(title="BUNKER", languages=("English",), genres=("Drama",)))
    match = MatchResult("unmatched", showing.title_key, local_key=showing.local_key)
    upsert_movie(db, showing, match, NOW, "cue-gulberg-lahore")
    before = db.movies.find_one({})
    assert before is not None and before["nowShowing"] is True

    store(db, "nueplex-dha-karachi", announced("Bunker", date(2027, 1, 22), "Urdu"))
    after = db.movies.find_one({})
    assert after is not None and db.movies.count_documents({}) == 1
    assert after["title"] == "Bunker"  # normal letters in place of capitals
    for key in ("nowShowing", "slug", "languages", "genres"):
        assert after[key] == before[key]


def listed(title: str, released: date | None) -> tuple[NormalizedMovie, MatchResult]:
    """The movie as a cinema lists it with showtimes (Cinepax gives a release date)."""
    movie = normalize_movie(RawMovie(title=title, languages=("Urdu",), release_date=released))
    return movie, MatchResult("unmatched", movie.title_key, local_key=movie.local_key)


def test_the_page_keeps_its_address_when_showtimes_begin(db: DB) -> None:
    store(db, "nueplex-dha-karachi", announced("Saraab", date(2027, 1, 8), "Urdu"))
    before = db.movies.find_one({})
    assert before is not None and before["announcedFor"] == "2027-01-08"
    db.upcoming.delete_many({})  # the chain has taken it off its list

    movie, match = listed("Saraab", date(2027, 1, 8))
    for _ in range(2):
        stored, _n = upsert_movie(db, movie, match, NOW, "cinepax-packages-mall")
        assert (stored.id, stored.slug) == (before["_id"], "saraab")
    assert db.movies.count_documents({}) == 1
    after = db.movies.find_one({})
    assert after is not None and after["nowShowing"] is True

    # Another film of that name, years apart, is another movie.
    movie, match = listed("Saraab", date(2019, 5, 1))
    assert upsert_movie(db, movie, match, NOW, "cinepax-packages-mall")[0].id != before["_id"]


def test_a_film_tmdb_learns_about_later_keeps_its_page(db: DB) -> None:
    store(db, "nueplex-dha-karachi", announced("Saraab", date(2027, 1, 8)))
    movie, _ = listed("Saraab", date(2027, 1, 8))
    matched = MatchResult("matched", movie.title_key, tmdb_id=77)
    stored, _n = upsert_movie(db, movie, matched, NOW, "cinepax-packages-mall")
    assert stored.slug == "saraab" and db.movies.count_documents({}) == 1


def test_an_announcement_finds_the_movie_another_chain_already_shows(db: DB) -> None:
    movie, match = listed("Saraab", date(2027, 1, 1))
    stored, _n = upsert_movie(db, movie, match, NOW, "cinepax-packages-mall")
    assert stored.slug == "saraab-2027"
    store(db, "nueplex-dha-karachi", announced("Saraab", date(2027, 1, 8)))
    assert db.movies.count_documents({}) == 1
    doc = db.upcoming.find_one({})
    assert doc is not None and doc["movieId"] == stored.id


class RecordingImages:
    """The image step's calls, without TMDB or the network."""

    rebuild = False

    def __init__(self) -> None:
        self.local_posters = load_config().local_posters
        self.calls: list[tuple[str, Any]] = []

    def poster_for(self, _movie_id: str, tmdb_id: int, *_rest: Any, **_kw: Any) -> tuple[str, int]:
        self.calls.append(("tmdb", tmdb_id))
        return "uploaded", 3

    def local_poster_for(
        self, _movie_id: str, url: str, *_rest: Any, **_kw: Any
    ) -> tuple[str, int]:
        self.calls.append(("cinema", url.rsplit("/", 1)[1]))
        return "uploaded", 3


def test_the_six_films_tmdb_did_not_find_get_a_poster(db: DB) -> None:
    """The real names of 2027-01-02, already stored without one, with the real aliases.yml."""
    films = [
        announced("Saraab", date(2027, 1, 8)),
        announced("Aakhri Darwaza The Last Door", date(2027, 1, 8)),
        announced("WHISPERS OF SINDHURA (URDU)", date(2027, 1, 15)),
        announced("18+Munafik:Fighting Devil (Indonesian Urdu Dubbed)", date(2027, 1, 15)),
        announced("Yousaf Khan Tumhara", date(2027, 3, 8)),
        announced("Winnie-the-Pooh: Blood and Honey III - The Lost Years", date(2027, 3, 10)),
    ]
    store(db, "cinepax-packages-mall", *films)
    before = {d["_id"]: d["slug"] for d in db.movies.find()}

    aliases = [Alias.from_config(a) for a in load_config().aliases]
    matcher = Matcher(None, AliasTable(manual=aliases))
    matches = {
        f.movie.title_key: matcher.match_upcoming(f.movie, f.release_date, "cinepax-packages-mall")
        for f in films
    }
    images: Any = RecordingImages()
    _store(db, images, load_config().cinema("cinepax-packages-mall"), films, matches, NOW)
    assert sorted(images.calls, key=str) == [
        ("cinema", "HO00002546"),
        ("cinema", "HO00002568"),
        ("cinema", "HO00002573"),
        ("tmdb", 1268053),
        ("tmdb", 1567791),
        ("tmdb", 1579442),
    ]
    # Stored posters: asked again only while one lacks its w640 phone copy.
    poster = {"key": "movies/x/poster-1", "width": 780, "height": 1170}
    db.movies.update_many({}, {"$set": {"poster": {**poster, "phone": True}}})
    db.movies.update_one({"slug": "saraab"}, {"$set": {"poster": poster}})
    again: Any = RecordingImages()
    _store(db, again, load_config().cinema("cinepax-packages-mall"), films, matches, NOW)
    assert len(again.calls) == 1
    slugs = {d["_id"]: d["slug"] for d in db.movies.find()}
    slugs.pop(next(i for i, s in slugs.items() if s == "aakhri-darwaza"))
    assert slugs.items() <= before.items()  # the same pages at the same addresses
