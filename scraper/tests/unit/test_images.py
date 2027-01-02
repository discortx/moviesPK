"""P1-23: the poster image step (plan §10.3 step 5a, §7.4.3) with botocore's Stubber."""

from __future__ import annotations

import hashlib
import io
from collections.abc import Iterator
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import Any

import boto3
import httpx
import mongomock
import pytest
import respx
from botocore.exceptions import ClientError, ConnectTimeoutError
from botocore.stub import ANY, Stubber
from bson import ObjectId
from PIL import Image

from moviespk_scraper.models.vocab import BACKDROP_WIDTHS
from moviespk_scraper.services.images import (
    WIDTHS,
    ImageStep,
    PosterProcessingError,
    process_backdrop,
    process_poster,
)
from moviespk_scraper.services.r2 import (
    CACHE_CONTROL,
    MAX_OBJECT_BYTES,
    R2Error,
    R2Store,
    UploadCapReached,
    delete_object,
    list_objects,
)
from moviespk_scraper.services.tmdb import PosterDownloadError, TmdbClient, TmdbMovie

NOW = datetime(2026, 11, 28, 12, 0, tzinfo=UTC)
BUCKET = "moviespk-dev"
MOVIE = ObjectId("6740a1b2c3d4e5f6a7b8c9d0")
_SERIES = {"id": 9, "poster_path": "/tv-p.jpg", "backdrop_path": "/tv-b.jpg"}


def wide(width: int = 1920, height: int = 1080) -> bytes:
    """A backdrop-shaped JPEG (TMDB backdrops are 16:9)."""
    return jpeg(width, height)


def jpeg(width: int = 1000, height: int = 1500, exif: bool = False) -> bytes:
    img = Image.new("RGB", (width, height), (200, 30, 30))
    out = io.BytesIO()
    if exif:
        meta = Image.Exif()
        meta[0x010E] = "secret camera note"  # ImageDescription
        img.save(out, format="JPEG", exif=meta)
    else:
        img.save(out, format="JPEG")
    return out.getvalue()


# --- processing ---------------------------------------------------------------------------


def test_four_webp_widths_keep_the_aspect_ratio() -> None:
    p = process_poster(jpeg(1000, 1500))
    assert set(p.variants) == set(WIDTHS) == {185, 342, 640, 780}
    for width, data in p.variants.items():
        with Image.open(io.BytesIO(data)) as img:
            assert img.format == "WEBP"
            assert img.width == width and img.height == round(1500 * width / 1000)
    assert (p.width, p.height) == (780, 1170)
    assert len(p.hash8) == 8 and int(p.hash8, 16) >= 0
    assert p.stem(str(MOVIE)) == f"movies/{MOVIE}/poster-{p.hash8}"


def test_never_upscales() -> None:
    p = process_poster(jpeg(300, 450))
    with Image.open(io.BytesIO(p.variants[780])) as img:
        assert img.size == (300, 450)
    assert (p.width, p.height) == (300, 450)


def test_metadata_is_stripped_and_alpha_dropped() -> None:
    p = process_poster(jpeg(exif=True))
    with Image.open(io.BytesIO(p.variants[342])) as img:
        assert not img.getexif() and "icc_profile" not in img.info
    rgba = io.BytesIO()
    Image.new("RGBA", (400, 600), (0, 0, 255, 128)).save(rgba, format="PNG")
    with Image.open(io.BytesIO(process_poster(rgba.getvalue()).variants[185])) as img:
        assert img.mode == "RGB"


def test_hash_is_deterministic_and_content_addressed() -> None:
    assert process_poster(jpeg()).hash8 == process_poster(jpeg()).hash8
    assert process_poster(jpeg()).hash8 != process_poster(jpeg(1000, 1400)).hash8


def test_backdrop_four_webp_widths_named_by_kind() -> None:
    p = process_backdrop(wide(3840, 2160))
    assert set(p.variants) == set(BACKDROP_WIDTHS) == {640, 780, 1280, 1920}
    with Image.open(io.BytesIO(p.variants[640])) as img:
        assert img.format == "WEBP" and img.size == (640, 360)
    with Image.open(io.BytesIO(p.variants[780])) as img:
        assert img.format == "WEBP" and img.size == (780, 439)
    with Image.open(io.BytesIO(p.variants[1920])) as img:
        assert img.size == (1920, 1080)
    assert (p.width, p.height) == (1920, 1080)  # stored size: the w1920 variant
    assert p.stem(str(MOVIE)) == f"movies/{MOVIE}/backdrop-{p.hash8}"
    assert all(len(b) < 1024 * 1024 for b in p.variants.values())  # under the R2 object cap


def test_backdrop_phone_copy_is_encoded_at_a_lower_quality() -> None:
    # Audit F-007: the w640 phone copy is quality 65, every other variant stays at 80.
    from moviespk_scraper.services import images as images_module

    with Image.open(io.BytesIO(wide(3840, 2160))) as raw:
        src = raw.convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)
    at = {}
    for q in (65, 80):
        out = io.BytesIO()
        src.save(out, format="WEBP", quality=q)
        at[q] = out.getvalue()
    p = process_backdrop(wide(3840, 2160))
    assert images_module.PHONE_QUALITY == 65
    assert p.variants[640] == at[65] != at[80]


def test_poster_phone_copy_is_encoded_at_a_lower_quality_and_keeps_the_key() -> None:
    p = process_poster(jpeg())
    with Image.open(io.BytesIO(jpeg())) as src:
        small = src.convert("RGB").resize((640, 960), Image.Resampling.LANCZOS)
    at = {}
    for quality in (65, 80):
        out = io.BytesIO()
        small.save(out, format="WEBP", quality=quality)
        at[quality] = out.getvalue()
    assert p.variants[640] == at[65] != at[80]
    # The key stays the hash of the w780, so posters stored before the copy keep theirs.
    assert p.hash8 == hashlib.sha256(p.variants[780]).hexdigest()[:8]


def test_the_phone_copy_does_not_change_the_backdrop_key() -> None:
    # The stem is the hash of the w1920 bytes, so a stored backdrop keeps its key when the
    # phone copy is added: the existing three objects are reused.
    p = process_backdrop(wide(3840, 2160))
    assert p.hash8 == hashlib.sha256(p.variants[1920]).hexdigest()[:8]


def test_backdrop_smaller_than_1920_is_never_upscaled() -> None:
    # The w1280 fallback: the w1920 variant keeps the source size, and so does the stored
    # width, so the web never asks for w1920 (it does only above 1280).
    p = process_backdrop(wide(1280, 720))
    with Image.open(io.BytesIO(p.variants[1920])) as img:
        assert img.size == (1280, 720)
    assert (p.width, p.height) == (1280, 720)


def test_undecodable_data_is_rejected() -> None:
    with pytest.raises(PosterProcessingError):
        process_poster(b"<html>not an image</html>")


# --- TMDB download ------------------------------------------------------------------------

CDN = "https://image.tmdb.org/t/p/"


@pytest.fixture
def tmdb() -> Iterator[TmdbClient]:
    with TmdbClient("eyJv4token", sleep=lambda _s: None) as client:
        yield client


@respx.mock
def test_download_sends_no_credentials_and_uses_w780(tmdb: TmdbClient) -> None:
    route = respx.get(f"{CDN}w780/abc.jpg").mock(
        return_value=httpx.Response(200, content=jpeg(), headers={"content-type": "image/jpeg"})
    )
    assert tmdb.download_poster(CDN, "/abc.jpg")[:2] == b"\xff\xd8"
    request = route.calls.last.request
    assert "authorization" not in request.headers and "api_key" not in str(request.url)


@pytest.mark.parametrize(
    ("headers", "content", "message"),
    [
        ({"content-type": "text/html"}, b"<html>", "content type"),
        ({"content-type": "image/jpeg", "content-length": str(6 * 1024 * 1024)}, b"x", "bytes"),
    ],
)
@respx.mock
def test_download_rejections(
    tmdb: TmdbClient, headers: dict[str, str], content: bytes, message: str
) -> None:
    respx.get(f"{CDN}w780/p.jpg").mock(
        return_value=httpx.Response(200, content=content, headers=headers)
    )
    with pytest.raises(PosterDownloadError, match=message):
        tmdb.download_poster(CDN, "/p.jpg")


@respx.mock
def test_download_stream_cap_without_content_length(tmdb: TmdbClient) -> None:
    """A server that omits (or lies about) Content-Length is still stopped at 5 MB."""

    def chunks() -> Iterator[bytes]:
        for _ in range(6):
            yield b"x" * (1024 * 1024)

    respx.get(f"{CDN}w780/p.jpg").mock(
        return_value=httpx.Response(200, content=chunks(), headers={"content-type": "image/jpeg"})
    )
    with pytest.raises(PosterDownloadError, match="exceeds"):
        tmdb.download_poster(CDN, "/p.jpg")


@respx.mock
def test_backdrop_download_uses_the_original(tmdb: TmdbClient) -> None:
    route = respx.get(f"{CDN}original/b.jpg").mock(
        return_value=httpx.Response(200, content=wide(), headers={"content-type": "image/jpeg"})
    )
    assert tmdb.download_backdrop(CDN, "/b.jpg")[:2] == b"\xff\xd8"
    assert route.called


@respx.mock
def test_backdrop_download_falls_back_to_w1280_when_the_original_is_refused(
    tmdb: TmdbClient,
) -> None:
    original = respx.get(f"{CDN}original/b.jpg").mock(
        return_value=httpx.Response(
            200,
            content=b"x",
            headers={"content-type": "image/jpeg", "content-length": str(6 * 1024 * 1024)},
        )
    )
    w1280 = respx.get(f"{CDN}w1280/b.jpg").mock(
        return_value=httpx.Response(
            200, content=wide(1280, 720), headers={"content-type": "image/jpeg"}
        )
    )
    assert tmdb.download_backdrop(CDN, "/b.jpg")[:2] == b"\xff\xd8"
    assert original.called and w1280.called
    assert tmdb.calls == 2


def test_backdrop_download_rejects_odd_paths(tmdb: TmdbClient) -> None:
    with pytest.raises(PosterDownloadError, match="unexpected backdrop path"):
        tmdb.download_backdrop(CDN, "/../x.jpg")


@pytest.mark.parametrize("path", ["abc.jpg", "/a/b.jpg", "/../x.jpg"])
def test_download_rejects_odd_paths(tmdb: TmdbClient, path: str) -> None:
    with pytest.raises(PosterDownloadError, match="unexpected"):
        tmdb.download_poster(CDN, path)


# --- R2 store (Stubber) --------------------------------------------------------------------


@pytest.fixture
def s3() -> Iterator[tuple[Any, Stubber]]:
    client = boto3.client(
        "s3",
        region_name="auto",
        endpoint_url="https://acct.r2.cloudflarestorage.com",
        aws_access_key_id="k",
        aws_secret_access_key="s",
    )
    with Stubber(client) as stubber:
        yield client, stubber
        stubber.assert_no_pending_responses()


def missing(stubber: Stubber, key: str) -> None:
    stubber.add_client_error(
        "head_object", "404", "Not Found", 404, expected_params={"Bucket": BUCKET, "Key": key}
    )


def put(stubber: Stubber, key: str) -> None:
    stubber.add_response(
        "put_object",
        {},
        {
            "Bucket": BUCKET,
            "Key": key,
            "Body": ANY,
            "ContentType": "image/webp",
            "CacheControl": CACHE_CONTROL,
        },
    )


def test_head_then_put_with_metadata(s3: tuple[Any, Stubber]) -> None:
    client, stubber = s3
    missing(stubber, "k.webp")
    put(stubber, "k.webp")
    assert R2Store(client, BUCKET).ensure("k.webp", b"webp") is True


def test_existing_object_is_not_uploaded_again(s3: tuple[Any, Stubber]) -> None:
    client, stubber = s3
    stubber.add_response("head_object", {}, {"Bucket": BUCKET, "Key": "k.webp"})
    store = R2Store(client, BUCKET)
    assert store.ensure("k.webp", b"webp") is False and store.uploads == 0


def test_object_over_1mb_is_refused_without_any_call(s3: tuple[Any, Stubber]) -> None:
    client, _ = s3
    with pytest.raises(R2Error, match="1 MB"):
        R2Store(client, BUCKET).ensure("k.webp", b"x" * (MAX_OBJECT_BYTES + 1))


def test_upload_cap(s3: tuple[Any, Stubber]) -> None:
    client, stubber = s3
    store = R2Store(client, BUCKET, max_uploads=1)
    missing(stubber, "a.webp")
    put(stubber, "a.webp")
    store.ensure("a.webp", b"1")
    missing(stubber, "b.webp")
    with pytest.raises(UploadCapReached):
        store.ensure("b.webp", b"2")


def test_head_server_error_is_an_r2_error(s3: tuple[Any, Stubber]) -> None:
    client, stubber = s3
    stubber.add_client_error("head_object", "InternalError", "boom", 500)
    with pytest.raises(R2Error, match="HEAD failed"):
        R2Store(client, BUCKET).ensure("k.webp", b"1")


class DownR2:
    """R2 out of reach: no answer at all, so botocore raises no ``ClientError``."""

    def __init__(self, reachable: str | None = None) -> None:
        self.reachable = reachable

    def __getattr__(self, name: str) -> Any:
        def call(**_kw: Any) -> Any:
            if name == self.reachable:
                raise ClientError({"Error": {"Code": "404"}}, "HeadObject")
            raise ConnectTimeoutError(endpoint_url="https://acct.r2.cloudflarestorage.com")

        return call

    def get_paginator(self, _name: str) -> Any:
        return SimpleNamespace(paginate=self.list_objects_v2)


def test_a_connection_problem_is_an_r2_error() -> None:
    down: Any = DownR2()
    with pytest.raises(R2Error, match="HEAD failed: ConnectTimeoutError"):
        R2Store(down, BUCKET).ensure("k.webp", b"1")
    with pytest.raises(R2Error, match="PUT failed: ConnectTimeoutError"):
        R2Store(DownR2("head_object"), BUCKET).ensure("k.webp", b"1")
    with pytest.raises(R2Error, match="LIST failed: ConnectTimeoutError"):
        list(list_objects(down, BUCKET))
    with pytest.raises(R2Error, match="DELETE failed: ConnectTimeoutError"):
        delete_object(down, BUCKET, "k.webp")


# --- the step ---------------------------------------------------------------------------------


class FakeTmdb:
    def __init__(
        self,
        data: bytes,
        poster_path: str | None = "/p.jpg",
        backdrop: bytes | None = None,
        backdrop_path: str | None = "/b.jpg",
    ) -> None:
        self.data = data
        self.poster_path = poster_path
        self.backdrop = backdrop if backdrop is not None else wide()
        self.backdrop_path = backdrop_path
        self.downloads = 0
        self.backdrop_downloads = 0
        self.details_calls = 0

    def configuration(self) -> Any:
        return SimpleNamespace(image_base_url=CDN)

    def movie_details(self, tmdb_id: int) -> TmdbMovie:
        self.details_calls += 1
        return TmdbMovie(
            tmdb_id, "T", None, None, 100, (), None, self.poster_path, self.backdrop_path
        )

    def download_poster(self, base: str, path: str) -> bytes:
        self.downloads += 1
        return self.data

    def download_backdrop(self, base: str, path: str) -> bytes:
        self.backdrop_downloads += 1
        return self.backdrop


@pytest.fixture
def db() -> Any:
    database = mongomock.MongoClient().db
    database.movies.insert_one({"_id": MOVIE, "poster": None})
    database.showtimes.insert_many([{"_id": "s1", "movieId": MOVIE, "movie": {"posterKey": None}}])
    return database


def step(tmdb: FakeTmdb, client: Any, db: Any, **kw: Any) -> ImageStep:
    return ImageStep(tmdb=tmdb, store=R2Store(client, BUCKET), db=db, **kw)  # type: ignore[arg-type]


def test_uploads_four_variants_then_stores_the_key(s3: tuple[Any, Stubber], db: Any) -> None:
    client, stubber = s3
    data = jpeg()
    stem = process_poster(data).stem(str(MOVIE))
    for w in WIDTHS:
        missing(stubber, f"{stem}-w{w}.webp")
        put(stubber, f"{stem}-w{w}.webp")
    outcome, puts = step(FakeTmdb(data), client, db).poster_for(str(MOVIE), 7, "/p.jpg", None, NOW)
    assert (outcome, puts) == ("uploaded", 4)
    assert db.movies.find_one({"_id": MOVIE})["poster"] == {
        "key": stem,
        "width": 780,
        "height": 1170,
        "phone": True,
    }
    assert db.showtimes.find_one({"_id": "s1"})["movie"]["posterKey"] == stem


def test_unchanged_poster_makes_zero_r2_calls(s3: tuple[Any, Stubber], db: Any) -> None:
    client, _ = s3  # no stubbed responses: any S3 call fails the test
    data = jpeg()
    stem = process_poster(data).stem(str(MOVIE))
    images = step(FakeTmdb(data), client, db)
    unchanged = images.poster_for(str(MOVIE), 7, "/p.jpg", stem, NOW, has_phone=True)
    assert unchanged == ("unchanged", 0)


def test_same_poster_without_the_phone_copy_gets_only_the_w640(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    # A poster stored before the phone copy existed: the three objects it has are found (HEAD)
    # and kept; only the w640 is uploaded, then the flag is set.
    client, stubber = s3
    data = jpeg()
    stem = process_poster(data).stem(str(MOVIE))
    old = {"key": stem, "width": 780, "height": 1170}
    db.movies.update_one({"_id": MOVIE}, {"$set": {"poster": old}})
    for w in WIDTHS:
        if w == 640:
            missing(stubber, f"{stem}-w{w}.webp")
            put(stubber, f"{stem}-w{w}.webp")
        else:
            stubber.add_response("head_object", {}, {"Bucket": BUCKET, "Key": f"{stem}-w{w}.webp"})
    images = step(FakeTmdb(data), client, db)
    assert images.poster_for(str(MOVIE), 7, "/p.jpg", stem, NOW) == ("uploaded", 1)
    assert db.movies.find_one({"_id": MOVIE})["poster"] == {**old, "phone": True}
    stubber.assert_no_pending_responses()


def test_rebuild_ignores_the_shortcut_but_never_reuploads(s3: tuple[Any, Stubber], db: Any) -> None:
    client, stubber = s3
    data = jpeg()
    stem = process_poster(data).stem(str(MOVIE))
    for w in WIDTHS:
        stubber.add_response("head_object", {}, {"Bucket": BUCKET, "Key": f"{stem}-w{w}.webp"})
    images = step(FakeTmdb(data), client, db, rebuild=True)
    assert images.poster_for(str(MOVIE), 7, "/p.jpg", stem, NOW) == ("uploaded", 0)


def test_failed_upload_keeps_the_previous_poster(s3: tuple[Any, Stubber], db: Any) -> None:
    client, stubber = s3
    data = jpeg()
    stem = process_poster(data).stem(str(MOVIE))
    missing(stubber, f"{stem}-w185.webp")
    stubber.add_client_error("put_object", "InternalError", "boom", 500)
    outcome, _ = step(FakeTmdb(data), client, db).poster_for(str(MOVIE), 7, "/p.jpg", None, NOW)
    assert outcome == "failed"
    assert db.movies.find_one({"_id": MOVIE})["poster"] is None  # only after all four exist


def test_bad_image_counts_as_failed_without_r2(s3: tuple[Any, Stubber], db: Any) -> None:
    client, _ = s3
    assert (
        step(FakeTmdb(b"junk"), client, db).poster_for(str(MOVIE), 7, "/p.jpg", None, NOW)[0]
        == "failed"
    )


def test_each_movie_at_most_once_per_run(s3: tuple[Any, Stubber], db: Any) -> None:
    client, _ = s3
    fake = FakeTmdb(jpeg())
    images = step(fake, client, db)
    stem = process_poster(fake.data).stem(str(MOVIE))
    images.poster_for(str(MOVIE), 7, "/p.jpg", stem, NOW, has_phone=True)
    assert images.poster_for(str(MOVIE), 7, "/p.jpg", stem, NOW) == ("skipped", 0)
    assert fake.downloads == 1


def test_a_movie_that_becomes_another_film_in_the_run_gets_that_films_art(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    # One title, two films (a cinema's own alias): the upsert cleared the first film's art, so
    # "once per run" counts per film, or the movie would be left without any.
    client, stubber = s3
    fake = FakeTmdb(jpeg())
    images = step(fake, client, db)
    poster, backdrop = process_poster(jpeg()), process_backdrop(wide())
    for tmdb_id in (1, 2, 1):
        db.movies.update_one({"_id": MOVIE}, {"$set": {"poster": None}, "$unset": {"backdrop": ""}})
        for w in WIDTHS:
            key = f"{poster.stem(str(MOVIE))}-w{w}.webp"
            stubber.add_response("head_object", {}, {"Bucket": BUCKET, "Key": key})
        for w in BACKDROP_WIDTHS:
            key = f"{backdrop.stem(str(MOVIE))}-w{w}.webp"
            stubber.add_response("head_object", {}, {"Bucket": BUCKET, "Key": key})
        images.poster_for(str(MOVIE), tmdb_id, "/p.jpg", None, NOW)
        images.backdrop_for(str(MOVIE), tmdb_id, None, None, NOW)
        stored = db.movies.find_one({"_id": MOVIE})
        assert stored["poster"] is not None and stored["backdrop"] is not None


def test_missing_poster_path_fetches_details_and_skips_when_tmdb_has_none(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    client, _ = s3
    fake = FakeTmdb(jpeg(), poster_path=None)
    assert step(fake, client, db).poster_for(str(MOVIE), 7, None, None, NOW) == ("skipped", 0)
    assert fake.details_calls == 1 and fake.downloads == 0


def test_cap_reached_reports_once(s3: tuple[Any, Stubber], db: Any) -> None:
    client, stubber = s3
    reports: list[str] = []
    other = ObjectId("6740a1b2c3d4e5f6a7b8c9d1")
    db.movies.insert_one({"_id": other, "poster": None})
    images = ImageStep(
        tmdb=FakeTmdb(jpeg()),
        store=R2Store(client, BUCKET, max_uploads=0),
        db=db,  # type: ignore[arg-type]
        on_cap_reached=lambda: reports.append("cap"),
    )
    for movie in (MOVIE, other):
        missing(stubber, f"{process_poster(jpeg()).stem(str(movie))}-w185.webp")
        assert images.poster_for(str(movie), 7, "/p.jpg", None, NOW)[0] == "failed"
    assert reports == ["cap"]


# --- the backdrop step -------------------------------------------------------------------


def test_backdrop_uploads_four_variants_and_leaves_showtimes_alone(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    client, stubber = s3
    stem = process_backdrop(wide()).stem(str(MOVIE))
    for w in BACKDROP_WIDTHS:
        missing(stubber, f"{stem}-w{w}.webp")
        put(stubber, f"{stem}-w{w}.webp")
    fake = FakeTmdb(jpeg())
    outcome, puts = step(fake, client, db).backdrop_for(str(MOVIE), 7, None, None, NOW)
    assert (outcome, puts) == ("uploaded", 4)
    assert db.movies.find_one({"_id": MOVIE})["backdrop"] == {
        "key": stem,
        "width": 1920,
        "height": 1080,
        "phone": True,
    }
    assert db.showtimes.find_one({"_id": "s1"})["movie"] == {"posterKey": None}
    assert fake.details_calls == 1 and fake.downloads == 0  # no poster download


def test_tmdb_without_backdrop_records_checked_none_and_drops_the_old_one(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    client, _ = s3  # no R2 call at all
    old = f"movies/{MOVIE}/backdrop-00000000"
    db.movies.update_one({"_id": MOVIE}, {"$set": {"backdrop": {"key": old}}})
    fake = FakeTmdb(jpeg(), backdrop_path=None)
    assert step(fake, client, db).backdrop_for(str(MOVIE), 7, None, old, NOW) == ("skipped", 0)
    assert db.movies.find_one({"_id": MOVIE})["backdrop"] is None  # checked: TMDB has none
    assert fake.backdrop_downloads == 0


def test_an_unreadable_series_keeps_the_stored_backdrop(s3: tuple[Any, Stubber], db: Any) -> None:
    client, _ = s3
    old = {"key": f"movies/{MOVIE}/backdrop-00000000", "width": 1280, "height": 720}
    db.movies.update_one({"_id": MOVIE}, {"$set": {"backdrop": old}})
    details = TmdbMovie(7, "T", None, None, 100, (), None, "/p.jpg", None, art_failed=True)
    images = step(FakeTmdb(jpeg()), client, db)
    assert images.backdrop_for(str(MOVIE), 7, details, old["key"], NOW) == ("failed", 0)  # type: ignore[arg-type]
    assert db.movies.find_one({"_id": MOVIE})["backdrop"] == old


def test_r2_out_of_reach_fails_the_images_not_the_run(db: Any) -> None:
    images = step(FakeTmdb(jpeg()), DownR2(), db)
    assert images.poster_for(str(MOVIE), 7, "/p.jpg", None, NOW) == ("failed", 0)
    assert images.backdrop_for(str(MOVIE), 7, None, None, NOW) == ("failed", 0)
    stored = db.movies.find_one({"_id": MOVIE})
    assert stored["poster"] is None and "backdrop" not in stored  # both asked for again


def test_refreshed_details_are_used_without_another_tmdb_call(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    client, _ = s3
    fake = FakeTmdb(jpeg())
    details = TmdbMovie(7, "T", None, None, 100, (), None, "/p.jpg", None)
    assert step(fake, client, db).backdrop_for(str(MOVIE), 7, details, None, NOW)[0] == "skipped"
    assert fake.details_calls == 0


def test_poster_and_backdrop_share_one_details_call(s3: tuple[Any, Stubber], db: Any) -> None:
    client, _ = s3
    fake = FakeTmdb(jpeg(), poster_path=None, backdrop_path=None)
    images = step(fake, client, db)
    images.poster_for(str(MOVIE), 7, None, None, NOW)
    images.backdrop_for(str(MOVIE), 7, None, None, NOW)
    assert fake.details_calls == 1


def test_unchanged_backdrop_makes_zero_r2_calls(s3: tuple[Any, Stubber], db: Any) -> None:
    client, _ = s3
    stem = process_backdrop(wide()).stem(str(MOVIE))
    images = step(FakeTmdb(jpeg()), client, db)
    unchanged = images.backdrop_for(str(MOVIE), 7, None, stem, NOW, has_phone=True)
    assert unchanged == ("unchanged", 0)
    assert images.backdrop_for(str(MOVIE), 7, None, stem, NOW) == ("skipped", 0)  # once a run


def test_same_backdrop_without_the_phone_copy_gets_only_the_w640(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    # Audit F-007: a backdrop stored before the phone copy existed. The three objects it has
    # are found (HEAD) and kept; only the w640 is uploaded, then the flag is set.
    client, stubber = s3
    stem = process_backdrop(wide()).stem(str(MOVIE))
    old = {"key": stem, "width": 1920, "height": 1080}
    db.movies.update_one({"_id": MOVIE}, {"$set": {"backdrop": old}})
    missing(stubber, f"{stem}-w640.webp")
    put(stubber, f"{stem}-w640.webp")
    for w in (780, 1280, 1920):
        stubber.add_response("head_object", {}, {"Bucket": BUCKET, "Key": f"{stem}-w{w}.webp"})
    images = step(FakeTmdb(jpeg()), client, db)
    assert images.backdrop_for(str(MOVIE), 7, None, stem, NOW) == ("uploaded", 1)
    assert db.movies.find_one({"_id": MOVIE})["backdrop"] == {**old, "phone": True}
    stubber.assert_no_pending_responses()


def test_failed_backdrop_upload_keeps_the_previous_state(s3: tuple[Any, Stubber], db: Any) -> None:
    client, stubber = s3
    stem = process_backdrop(wide()).stem(str(MOVIE))
    missing(stubber, f"{stem}-w640.webp")
    stubber.add_client_error("put_object", "InternalError", "boom", 500)
    outcome, _ = step(FakeTmdb(jpeg()), client, db).backdrop_for(str(MOVIE), 7, None, None, NOW)
    assert outcome == "failed"
    assert "backdrop" not in db.movies.find_one({"_id": MOVIE})  # still "not checked": retried


def test_bad_backdrop_image_fails_without_touching_the_poster(
    s3: tuple[Any, Stubber], db: Any
) -> None:
    client, _ = s3
    fake = FakeTmdb(jpeg(), backdrop=b"junk")
    assert step(fake, client, db).backdrop_for(str(MOVIE), 7, None, None, NOW)[0] == "failed"
    assert db.movies.find_one({"_id": MOVIE})["poster"] is None


def test_r2_settings_need_all_four_and_never_show_secrets(monkeypatch: pytest.MonkeyPatch) -> None:
    from moviespk_scraper.services.r2 import R2Settings, make_client

    for name in ("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"):
        monkeypatch.delenv(name, raising=False)
    assert R2Settings.from_env() is None
    monkeypatch.setenv("R2_ACCOUNT_ID", "acct")
    monkeypatch.setenv("R2_ACCESS_KEY_ID", "AKIDSECRET")
    monkeypatch.setenv("R2_SECRET_ACCESS_KEY", "SUPERSECRET")
    assert R2Settings.from_env() is None  # bucket still missing
    monkeypatch.setenv("R2_BUCKET", BUCKET)
    settings = R2Settings.from_env()
    assert settings is not None
    assert "SECRET" not in repr(settings) and BUCKET in repr(settings)
    client = make_client(settings)
    assert client.meta.endpoint_url == "https://acct.r2.cloudflarestorage.com"
    assert client.meta.region_name == "auto"


def test_dry_run_builds_no_image_step(monkeypatch: pytest.MonkeyPatch) -> None:
    """A dry run (no database) never creates the image step, so it makes zero S3 calls."""
    import argparse

    from moviespk_scraper.cli import _image_step

    for name, value in {
        "R2_ACCOUNT_ID": "acct",
        "R2_ACCESS_KEY_ID": "k",
        "R2_SECRET_ACCESS_KEY": "s",
        "R2_BUCKET": BUCKET,
    }.items():
        monkeypatch.setenv(name, value)
    args = argparse.Namespace(rebuild_images=False)
    with TmdbClient("key", sleep=lambda _s: None) as tmdb_client:
        assert _image_step(args, None, tmdb_client, None) is None  # dry run: db is None
    assert _image_step(args, mongomock.MongoClient().db, None, None) is None  # no TMDB key


# --- when the runner asks for images ------------------------------------------------------


class RecordingImages:
    def __init__(self, rebuild: bool = False, series_art: dict[int, int] | None = None) -> None:
        self.rebuild = rebuild
        self.tmdb = SimpleNamespace(series_art=series_art or {})
        self.local_posters: dict[str, str] = {}
        self.calls: list[str] = []

    def local_poster_for(self, _movie_id: str, url: str, *_a: Any, **_kw: Any) -> tuple[str, int]:
        self.calls.append(url)
        return "uploaded", 3

    def poster_for(self, *_a: Any, **_kw: Any) -> tuple[str, int]:
        self.calls.append("poster")
        return "uploaded", 3

    def backdrop_for(self, *_a: Any, **_kw: Any) -> tuple[str, int]:
        self.calls.append("backdrop")
        return "failed", 0


def run_images(images: RecordingImages, stored: Any, details: Any = None) -> Any:
    from moviespk_scraper.runner import _run_images

    match = SimpleNamespace(
        status="matched", tmdb_id=7, local_key=None, details=details, poster_path=None
    )
    result = SimpleNamespace(matches={"k": match}, images_uploaded=0, images_failed=0)
    counts = SimpleNamespace(stored={"k": stored})
    _run_images(images, result, counts, SimpleNamespace(now=NOW))  # type: ignore[arg-type]
    return result


def stored(
    poster: str | None,
    backdrop: str | None,
    checked: bool,
    phone: bool = True,
    poster_phone: bool = True,
) -> Any:
    return SimpleNamespace(
        id=MOVIE,
        poster_key=poster,
        poster_phone=poster_phone and poster is not None,
        backdrop_key=backdrop,
        backdrop_checked=checked,
        backdrop_phone=phone and backdrop is not None,
    )


@pytest.mark.parametrize(
    ("movie", "details", "rebuild", "expected"),
    [
        # An existing movie from before backdrops: poster done, backdrop never checked.
        (stored("p", None, False), None, False, ["backdrop"]),
        # Checked, and TMDB had none: not asked again until its TMDB data is refreshed.
        (stored("p", None, True), None, False, []),
        (stored("p", "b", True), None, False, []),
        # A backdrop from before the phone copy (audit F-007): asked again until it has one.
        (stored("p", "b", True, phone=False), None, False, ["backdrop"]),
        # The same for a poster from before its phone copy.
        (stored("p", "b", True, poster_phone=False), None, False, ["poster"]),
        (stored(None, None, True), None, False, ["poster"]),
        # Refreshed from TMDB this run, or --rebuild-images: both.
        (stored("p", "b", True), object(), False, ["poster", "backdrop"]),
        (stored("p", "b", True), None, True, ["poster", "backdrop"]),
    ],
)
def test_runner_asks_for_each_image_only_when_needed(
    movie: Any, details: Any, rebuild: bool, expected: list[str]
) -> None:
    images = RecordingImages(rebuild)
    result = run_images(images, movie, details)
    assert images.calls == expected
    assert result.images_uploaded == (3 if "poster" in expected else 0)
    assert result.images_failed == (1 if "backdrop" in expected else 0)


def test_runner_asks_again_for_a_backdrop_the_film_can_borrow() -> None:
    images = RecordingImages(series_art={7: 9})
    run_images(images, stored("p", None, True))  # checked before the series was configured
    assert images.calls == ["backdrop"]
    images = RecordingImages(series_art={7: 9})
    run_images(images, stored("p", "b", True))
    assert images.calls == []


# --- series art (aliases.yml series_art_id) -----------------------------------------------

API = "https://api.themoviedb.org/3"


@pytest.mark.parametrize(
    ("own", "series", "expected", "failed"),
    [
        ((None, None), httpx.Response(200, json=_SERIES), ("/tv-p.jpg", "/tv-b.jpg"), False),
        (("/film.jpg", None), httpx.Response(200, json=_SERIES), ("/film.jpg", "/tv-b.jpg"), False),
        # Art never fails the match, but "could not read it" is not "there is none".
        ((None, None), httpx.Response(404), (None, None), True),
        (("/film.jpg", None), httpx.Response(200, json={"id": 1}), ("/film.jpg", None), True),
    ],
)
@respx.mock
def test_missing_art_is_borrowed_from_the_series(
    own: tuple[str | None, str | None],
    series: httpx.Response,
    expected: tuple[str | None, str | None],
    failed: bool,
) -> None:
    film = {"id": 7, "title": "Finale", "poster_path": own[0], "backdrop_path": own[1]}
    respx.get(f"{API}/movie/7").mock(return_value=httpx.Response(200, json=film))
    respx.get(f"{API}/tv/9").mock(return_value=series)
    with TmdbClient("eyJv4token", sleep=lambda _s: None, series_art={7: 9}) as client:
        movie = client.movie_details(7)
    assert (movie.poster_path, movie.backdrop_path) == expected
    assert movie.art_failed is failed
    assert movie.title == "Finale"


@respx.mock
def test_a_film_with_its_own_art_never_asks_for_the_series() -> None:
    film = {"id": 7, "title": "Finale", "poster_path": "/p.jpg", "backdrop_path": "/b.jpg"}
    respx.get(f"{API}/movie/7").mock(return_value=httpx.Response(200, json=film))
    series = respx.get(f"{API}/tv/9")
    with TmdbClient("eyJv4token", sleep=lambda _s: None, series_art={7: 9}) as client:
        assert client.movie_details(7).poster_path == "/p.jpg"
    assert not series.called


# --- a wider backdrop than TMDB's default -------------------------------------------------


def still(path: str, width: Any, rating: float = 0.0, lang: str | None = None) -> dict[str, Any]:
    return {"file_path": path, "width": width, "vote_average": rating, "iso_639_1": lang}


@pytest.mark.parametrize(
    ("default", "backdrops", "expected"),
    [
        # Too narrow, and TMDB has wider ones: the widest.
        (
            "/b.jpg",
            [still("/b.jpg", 1280, 9), still("/m.jpg", 1600), still("/w.jpg", 1920)],
            "/w.jpg",
        ),
        # 4K gains nothing over 1920, the widest stored copy, and may be over the 5 MB limit.
        (
            "/b.jpg",
            [still("/b.jpg", 1280), still("/4k.jpg", 3840, 9), still("/w.jpg", 1920)],
            "/w.jpg",
        ),
        (
            "/b.jpg",
            [still("/b.jpg", 1280), still("/m.jpg", 1600), still("/4k.jpg", 3840)],
            "/4k.jpg",
        ),
        # Equal widths: the best rated, then the path, whatever the order.
        (
            "/b.jpg",
            [still("/b.jpg", 1280), still("/x.jpg", 1920), still("/y.jpg", 1920, 5)],
            "/y.jpg",
        ),
        ("/b.jpg", [still("/b.jpg", 1280), still("/y.jpg", 1920), still("/x.jpg", 1920)], "/x.jpg"),
        # Sharp enough: TMDB's own choice stays, even next to a wider one.
        ("/b.jpg", [still("/b.jpg", 1600), still("/w.jpg", 3840, 9)], "/b.jpg"),
        # Nothing sharp to change to.
        ("/b.jpg", [still("/b.jpg", 1280), still("/c.jpg", 1599)], "/b.jpg"),
        # One with lettering is never chosen.
        ("/b.jpg", [still("/b.jpg", 1280), still("/ur.jpg", 1920, 9, "ur")], "/b.jpg"),
        # The default's width is unknown: it stays.
        ("/b.jpg", [still("/w.jpg", 1920)], "/b.jpg"),
        # No default (never seen while the list has images): use what there is.
        (None, [still("/w.jpg", 1920)], "/w.jpg"),
        (None, [], None),
        # Odd payloads never fail the details.
        ("/b.jpg", None, "/b.jpg"),
        ("/b.jpg", [None, {}, still("/b.jpg", "1280"), still("/w.jpg", None)], "/b.jpg"),
    ],
)
@respx.mock
def test_a_narrow_default_backdrop_gives_way_to_a_sharp_one(
    default: str | None, backdrops: Any, expected: str | None
) -> None:
    film = {"id": 7, "title": "Finale", "poster_path": "/p.jpg", "backdrop_path": default}
    body = {**film, "images": {"backdrops": backdrops}}
    route = respx.get(f"{API}/movie/7").mock(return_value=httpx.Response(200, json=body))
    with TmdbClient("eyJv4token", sleep=lambda _s: None) as client:
        movie = client.movie_details(7)
    assert (movie.poster_path, movie.backdrop_path) == ("/p.jpg", expected)
    params = route.calls.last.request.url.params  # one request, for textless images only
    assert route.call_count == 1
    assert (params["append_to_response"], params["include_image_language"]) == ("images", "null")


@respx.mock
def test_a_borrowed_backdrop_is_a_sharp_one_too() -> None:
    film = {"id": 7, "title": "Finale", "poster_path": "/p.jpg", "backdrop_path": None}
    images = {"backdrops": [still("/tv-b.jpg", 1280), still("/tv-w.jpg", 1920)]}
    respx.get(f"{API}/movie/7").mock(return_value=httpx.Response(200, json=film))
    respx.get(f"{API}/tv/9").mock(
        return_value=httpx.Response(200, json={**_SERIES, "images": images})
    )
    with TmdbClient("eyJv4token", sleep=lambda _s: None, series_art={7: 9}) as client:
        assert client.movie_details(7).backdrop_path == "/tv-w.jpg"


# --- approved cinema posters (aliases.yml poster_url) -------------------------------------

POSTER_URL = "https://cinema.test/CDN/poster/1?scheme=HeadOffice"


@respx.mock
def test_approved_poster_is_stored_like_a_tmdb_one(s3: tuple[Any, Stubber], db: Any) -> None:
    client, stubber = s3
    data = jpeg()
    stem = process_poster(data).stem(str(MOVIE))
    for w in WIDTHS:
        missing(stubber, f"{stem}-w{w}.webp")
        put(stubber, f"{stem}-w{w}.webp")
    route = respx.get(POSTER_URL).mock(
        return_value=httpx.Response(200, content=data, headers={"content-type": "image/jpeg"})
    )
    with TmdbClient("eyJv4token", sleep=lambda _s: None) as tmdb_client:
        images = ImageStep(
            tmdb=tmdb_client, store=R2Store(client, BUCKET), db=db, user_agent="TestBot/1"
        )
        assert images.local_poster_for(str(MOVIE), POSTER_URL, None, NOW) == ("uploaded", 4)
    assert db.movies.find_one({"_id": MOVIE})["poster"]["key"] == stem
    assert db.showtimes.find_one({"_id": "s1"})["movie"]["posterKey"] == stem
    request = route.calls.last.request
    assert "authorization" not in request.headers  # the TMDB key stays with TMDB
    assert request.headers["user-agent"] == "TestBot/1"


@respx.mock
def test_approved_poster_that_is_gone_fails_quietly(s3: tuple[Any, Stubber], db: Any) -> None:
    client, _ = s3
    respx.get(POSTER_URL).mock(return_value=httpx.Response(404))
    with TmdbClient("eyJv4token", sleep=lambda _s: None) as tmdb_client:
        images = ImageStep(tmdb=tmdb_client, store=R2Store(client, BUCKET), db=db)
        assert images.local_poster_for(str(MOVIE), POSTER_URL, None, NOW) == ("failed", 0)
    assert db.movies.find_one({"_id": MOVIE})["poster"] is None


@pytest.mark.parametrize(
    ("status", "local_key", "poster", "expected"),
    [
        ("unmatched", "short", None, [POSTER_URL]),
        ("unmatched", "short", "p", []),  # already stored
        ("unmatched", "another", None, []),  # not approved
        ("matched", "short", None, ["poster", "backdrop"]),  # TMDB has it: TMDB's poster
    ],
)
def test_runner_uses_an_approved_poster_only_for_its_unmatched_film(
    status: str, local_key: str, poster: str | None, expected: list[str]
) -> None:
    from moviespk_scraper.runner import _run_images

    images = RecordingImages()
    images.local_posters = {"short": POSTER_URL}
    tmdb_id = 7 if status == "matched" else None
    match = SimpleNamespace(
        status=status, tmdb_id=tmdb_id, local_key=local_key, details=None, poster_path=None
    )
    result = SimpleNamespace(matches={"k": match}, images_uploaded=0, images_failed=0)
    counts = SimpleNamespace(stored={"k": stored(poster, None, False)})
    _run_images(images, result, counts, SimpleNamespace(now=NOW))  # type: ignore[arg-type]
    assert images.calls == expected
