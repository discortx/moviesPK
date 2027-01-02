"""Poster image step (plan §10.3 step 5a, §11.3, P1-23).

For each matched movie touched in a run, at most once per run, and only when it has no
poster, its poster has no phone copy yet, its TMDB data was refreshed this run, or
`--rebuild-images` is set:

1. Download the TMDB `w780` poster (TMDB throttle, 10 s, JPEG/PNG/WebP, ≤ 5 MB).
2. Process with Pillow: pixel limit, decode, RGB, metadata stripped; widths 185, 342, 640,
   780 (aspect kept, never upscaled); WebP quality 80, but 65 for w640. That is the phone copy:
   on narrow screens the home and city hero shows the poster, and it is the page's LCP image.
   At w780 a detailed poster is over 200 KB and made it late; w640 at 65 is under half that.
3. `hash8` = first 8 hex characters of SHA-256 of the w780 WebP bytes; key stem
   `movies/{movieId}/poster-{hash8}`.
4. Stem equal to `movies.poster.key`, and its `phone` set → stop (no R2 call), unless
   rebuilding. Otherwise
   HEAD each variant and PUT the missing ones (1 MB and 200-per-run caps, `services/r2.py`).
5. Only after all four variants exist: `movies.poster = {key, width, height, phone: true}`
   (w780 size; the web asks for w640 only when `phone` is set, so older posters keep working)
   and `showtimes.movie.posterKey`. Old objects become orphans for the monthly cleanup.
6. Any failure is logged and counted (`imagesFailed`); the previous poster is kept; the
   cinema run never fails because of an image.

Backdrops (the wide TMDB still for the city hero; figma-redesign-plan.md PR 0) take the
same path with their own step, so a backdrop problem never touches the poster:

* the TMDB `original` backdrop (`w1280` if the original is refused) → WebP at 640, 780, 1280
  and 1920 px (never upscaled: a smaller source gives same-size copies); `hash8` of the w1920
  bytes; stem `movies/{movieId}/backdrop-{hash8}`. The hero runs edge to edge, so w1280 alone
  looked soft on wide and high-density screens;
* w640 is the phone copy (audit F-007): the hero's backdrop is the page's LCP image, and on a
  phone w780 or larger made it late. It is encoded at quality 65, which under the hero's
  shade looks like the w780 at 80 at about half the bytes;
* `movies.backdrop = {key, width, height, phone: true}` (the w1920 variant's actual size)
  once all four variants exist. The web asks for w1920 only when `width` is over 1280, and
  for w640 only when `phone` is set, so older backdrops keep working. A stored backdrop
  without `phone` is processed again on the next run that shows the movie: the variants it
  has are found by HEAD and kept (one PUT, the w640), then `phone` is set;
* TMDB has no backdrop → `movies.backdrop = null`, which means "checked, none" (a missing
  field means "not checked yet"), so the movie is not asked again until its TMDB data is
  refreshed: daily while it lacks art (`pipeline/match.py`). A previous backdrop is dropped
  then too, as TMDB no longer has it; its objects become orphans for the monthly cleanup.
  When the art of the film's TV series could not be read, nothing is known: the stored
  backdrop stays and the step counts as failed;
* not denormalised into showtimes (only the hero uses it).
"""

from __future__ import annotations

import hashlib
import io
import threading
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Literal

from bson import ObjectId
from PIL import Image, UnidentifiedImageError
from structlog.typing import FilteringBoundLogger

from ..core.logging import get_logger
from ..db import repositories as repo
from ..db.client import DB
from ..models.vocab import (
    BACKDROP_PHONE_WIDTH,
    BACKDROP_WIDTHS,
    POSTER_PHONE_WIDTH,
    POSTER_WIDTHS,
)
from .r2 import R2Error, R2Store, UploadCapReached
from .tmdb import TmdbClient, TmdbError, TmdbMovie

WIDTHS = POSTER_WIDTHS
WEBP_QUALITY = 80
#: The phone copies only, poster and backdrop (see the module docstring).
PHONE_QUALITY = 65
#: Decompression-bomb guard: no TMDB poster is anywhere near this (w780 is about 780 x 1170).
MAX_PIXELS = 20_000_000

Outcome = Literal["uploaded", "unchanged", "skipped", "failed"]


class PosterProcessingError(Exception):
    pass


@dataclass(frozen=True)
class Processed:
    variants: dict[int, bytes]  # width label → WebP bytes
    width: int  # actual size of the w780 variant
    height: int
    hash8: str
    kind: Literal["poster", "backdrop"] = "poster"

    def stem(self, movie_id: str) -> str:
        return f"movies/{movie_id}/{self.kind}-{self.hash8}"


def process_poster(data: bytes) -> Processed:
    """Decode, strip metadata, resize to the four widths and encode WebP."""
    return _process(data, WIDTHS, 780, "poster", {POSTER_PHONE_WIDTH: PHONE_QUALITY})


def process_backdrop(data: bytes) -> Processed:
    """The same for a backdrop: four widths, named and hashed by the w1920 variant."""
    return _process(data, BACKDROP_WIDTHS, 1920, "backdrop", {BACKDROP_PHONE_WIDTH: PHONE_QUALITY})


def _process(
    data: bytes,
    widths: tuple[int, ...],
    main: int,
    kind: Literal["poster", "backdrop"],
    quality: dict[int, int] | None = None,
) -> Processed:
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    try:
        with Image.open(io.BytesIO(data)) as src:
            if src.width * src.height > MAX_PIXELS:
                raise PosterProcessingError("poster is too large to decode safely")
            src.load()
            rgb = src.convert("RGB")  # drops alpha and palette; new image has no metadata
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise PosterProcessingError(f"cannot decode poster: {type(exc).__name__}") from exc

    variants: dict[int, bytes] = {}
    main_size = (0, 0)
    for width in widths:
        if rgb.width > width:  # never upscale
            height = max(1, round(rgb.height * width / rgb.width))
            img = rgb.resize((width, height), Image.Resampling.LANCZOS)
        else:
            img = rgb
        out = io.BytesIO()
        q = (quality or {}).get(width, WEBP_QUALITY)
        img.save(out, format="WEBP", quality=q)  # no exif/icc passed → none kept
        variants[width] = out.getvalue()
        if width == main:
            main_size = img.size
    digest = hashlib.sha256(variants[main]).hexdigest()
    return Processed(variants, main_size[0], main_size[1], digest[:8], kind)


@dataclass
class ImageCounts:
    uploaded: int = 0
    failed: int = 0


@dataclass
class ImageStep:
    """One per run; shared by the cinema threads."""

    tmdb: TmdbClient
    store: R2Store
    db: DB
    rebuild: bool = False
    log: FilteringBoundLogger = field(default_factory=get_logger)
    on_cap_reached: Any = None  # callable() → None, called once per run
    #: ``localKey`` → approved poster URL, for films TMDB does not have (``poster_url``).
    local_posters: dict[str, str] = field(default_factory=dict)
    user_agent: str = ""
    #: Movie id → the ``tmdbId`` it was handled as (``None`` = a film TMDB does not have). A
    #: movie that becomes another film in the run has lost its art, so it is handled again.
    _done: dict[str, int | None] = field(default_factory=dict)
    _backdrops_done: dict[str, int | None] = field(default_factory=dict)
    _details: dict[int, TmdbMovie] = field(default_factory=dict)
    _lock: threading.Lock = field(default_factory=threading.Lock)
    _image_base: str | None = None
    _cap_reported: bool = False

    def _base(self) -> str:
        if self._image_base is None:
            self._image_base = self.tmdb.configuration().image_base_url
        return self._image_base

    def poster_for(
        self,
        movie_id: str,
        tmdb_id: int,
        poster_path: str | None,
        current_key: str | None,
        now: datetime,
        *,
        has_phone: bool = False,
    ) -> tuple[Outcome, int]:
        """Run steps 1-5 for one movie. ``has_phone``: the stored poster is marked as having
        its w640 copy. Returns (outcome, PUT count). Never raises."""
        with self._lock:
            if self._done.get(movie_id, 0) == tmdb_id:
                return "skipped", 0
            self._done[movie_id] = tmdb_id
        log = self.log.bind(phase="images", movieId=movie_id)
        try:
            if poster_path is None:
                poster_path = self._movie_details(tmdb_id).poster_path
            if poster_path is None:
                log.info("images.no_poster", tmdbId=tmdb_id)
                return "skipped", 0
            data = self.tmdb.download_poster(self._base(), poster_path)
            return self._save_poster(movie_id, data, current_key, has_phone, now, log)
        except (TmdbError, PosterProcessingError, R2Error, UploadCapReached) as exc:
            return self._poster_failed(exc, log)

    def local_poster_for(
        self,
        movie_id: str,
        url: str,
        current_key: str | None,
        now: datetime,
        *,
        has_phone: bool = False,
    ) -> tuple[Outcome, int]:
        """The same for a film TMDB does not have, from its approved URL. Never raises."""
        with self._lock:
            if movie_id in self._done:
                return "skipped", 0
            self._done[movie_id] = None
        log = self.log.bind(phase="images", movieId=movie_id)
        try:
            data = self.tmdb.download_external_poster(url, self.user_agent)
            return self._save_poster(movie_id, data, current_key, has_phone, now, log)
        except (TmdbError, PosterProcessingError, R2Error, UploadCapReached) as exc:
            return self._poster_failed(exc, log)

    def _poster_failed(self, exc: Exception, log: FilteringBoundLogger) -> tuple[Outcome, int]:
        if isinstance(exc, UploadCapReached):
            self._report_cap()
            log.warning("images.cap_reached")
        else:
            log.warning("images.failed", error=type(exc).__name__, detail=str(exc)[:200])
        return "failed", 0

    def _save_poster(
        self,
        movie_id: str,
        data: bytes,
        current_key: str | None,
        has_phone: bool,
        now: datetime,
        log: FilteringBoundLogger,
    ) -> tuple[Outcome, int]:
        processed = process_poster(data)
        stem = processed.stem(movie_id)
        if stem == current_key and has_phone and not self.rebuild:
            log.info("images.unchanged", key=stem)
            return "unchanged", 0
        puts = 0
        for width in WIDTHS:
            if self.store.ensure(f"{stem}-w{width}.webp", processed.variants[width]):
                puts += 1
        self._store_key(movie_id, stem, processed, now)
        log.info(
            "images.stored",
            key=stem,
            uploads=puts,
            bytes=sum(len(b) for b in processed.variants.values()),
        )
        return "uploaded", puts

    def backdrop_for(
        self,
        movie_id: str,
        tmdb_id: int,
        details: TmdbMovie | None,
        current_key: str | None,
        now: datetime,
        *,
        has_phone: bool = False,
    ) -> tuple[Outcome, int]:
        """The backdrop for one movie, at most once per run and film. ``details`` is this run's TMDB
        data when it was refreshed, else ``None`` (fetched here, shared with the poster).
        ``has_phone``: the stored backdrop is marked as having its w640 copy.
        Returns (outcome, PUT count). Never raises."""
        with self._lock:
            if self._backdrops_done.get(movie_id, 0) == tmdb_id:
                return "skipped", 0
            self._backdrops_done[movie_id] = tmdb_id
        log = self.log.bind(phase="images", movieId=movie_id)
        try:
            found = details or self._movie_details(tmdb_id)
            path = found.backdrop_path
            if path is None and found.art_failed:  # unknown, not "TMDB has none": keep it
                log.warning("images.backdrop_unknown", tmdbId=tmdb_id, kept=current_key)
                return "failed", 0
            if path is None:
                log.info("images.no_backdrop", tmdbId=tmdb_id, dropped=current_key)
                self._store_backdrop(movie_id, None, now)
                return "skipped", 0
            processed = process_backdrop(self.tmdb.download_backdrop(self._base(), path))
            stem = processed.stem(movie_id)
            if stem == current_key and has_phone and not self.rebuild:
                log.info("images.backdrop_unchanged", key=stem)
                return "unchanged", 0
            puts = 0
            for width in BACKDROP_WIDTHS:
                if self.store.ensure(f"{stem}-w{width}.webp", processed.variants[width]):
                    puts += 1
            stored = {"key": stem, "width": processed.width, "height": processed.height}
            self._store_backdrop(movie_id, {**stored, "phone": True}, now)
            log.info(
                "images.backdrop_stored",
                key=stem,
                uploads=puts,
                bytes=sum(len(b) for b in processed.variants.values()),
            )
            return "uploaded", puts
        except UploadCapReached:
            self._report_cap()
            log.warning("images.cap_reached")
            return "failed", 0
        except (TmdbError, PosterProcessingError, R2Error) as exc:
            log.warning("images.backdrop_failed", error=type(exc).__name__, detail=str(exc)[:200])
            return "failed", 0

    def _movie_details(self, tmdb_id: int) -> TmdbMovie:
        """TMDB details, fetched at most once per movie per run (poster and backdrop)."""
        cached = self._details.get(tmdb_id)
        if cached is None:
            cached = self._details[tmdb_id] = self.tmdb.movie_details(tmdb_id)
        return cached

    def _store_backdrop(
        self, movie_id: str, backdrop: dict[str, Any] | None, now: datetime
    ) -> None:
        self.db[repo.MOVIES].update_one(
            {"_id": ObjectId(movie_id)}, {"$set": {"backdrop": backdrop, "updatedAt": now}}
        )

    def _store_key(self, movie_id: str, stem: str, processed: Processed, now: datetime) -> None:
        oid = ObjectId(movie_id)
        poster = {"key": stem, "width": processed.width, "height": processed.height, "phone": True}
        self.db[repo.MOVIES].update_one(
            {"_id": oid}, {"$set": {"poster": poster, "updatedAt": now}}
        )
        self.db[repo.SHOWTIMES].update_many({"movieId": oid}, {"$set": {"movie.posterKey": stem}})

    def _report_cap(self) -> None:
        with self._lock:
            if self._cap_reported:
                return
            self._cap_reported = True
        if self.on_cap_reached is not None:
            self.on_cap_reached()
