"""TMDB client (plan §10.4 step 7, P1-09).

* One client per run, shared by API calls and (P1-23) poster downloads.
* **At most 5 requests per second** across all threads (≥ 200 ms between request starts).
* Retries timeouts, connection errors, 5xx and 429 (``Retry-After`` honoured up to 60 s,
  else exponential backoff), 3 attempts; then :class:`TmdbError`.
* Timeout 10 s. Logs carry the path only, never the key or the query string.
* The key comes from ``TMDB_API_KEY``: a v4 read access token (a JWT, ``eyJ…``) is sent as
  ``Authorization: Bearer``; a v3 key as the ``api_key`` query parameter.
* ``/configuration`` (the image base URL) is fetched at most once per run, and callers that
  persist it may pass a cached copy younger than 7 days instead (plan P1-09).

TMDB data is used under its non-commercial terms with the required attribution (OD5).
"""

from __future__ import annotations

import random
import threading
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass, replace
from datetime import UTC, date, datetime, timedelta
from types import TracebackType
from typing import Any, Self

import httpx
from structlog.typing import FilteringBoundLogger
from tenacity import RetryCallState, Retrying, retry_if_exception, stop_after_attempt

from ..core.logging import get_logger
from ..core.retry import parse_retry_after
from ..models.vocab import BACKDROP_WIDTHS

API_BASE = "https://api.themoviedb.org/3"
DEFAULT_IMAGE_BASE = "https://image.tmdb.org/t/p/"
MIN_INTERVAL_S = 0.2  # 5 requests per second
TIMEOUT_S = 10.0
ATTEMPTS = 3
RETRY_AFTER_MAX_S = 60.0
CONFIG_MAX_AGE = timedelta(days=7)
POSTER_SIZE = "w780"
#: The wide still for the city hero, which runs edge to edge: the original (usually 1920 or
#: 3840 px wide), so the w1920 variant is a downscale, never an upscale of TMDB's w1280.
BACKDROP_SIZE = "original"
#: Used when the original is refused (over 5 MB, or an unexpected type or status).
BACKDROP_FALLBACK_SIZE = "w1280"
#: Narrower backdrops look soft in the movie page's header and get no extra slide in the hero
#: (web ``HERO_BACKDROP_MIN_WIDTH``), so a wider one replaces a default below this.
SHARP_BACKDROP_WIDTH = 1600
#: Added to a details call: the textless backdrops with their sizes, in the same request.
#: ``include_image_language`` is needed because ``language`` filters images too. Textless
#: only: TMDB's default is a textless one whenever it has any (checked 2026-12-30).
ART_PARAMS = {"append_to_response": "images", "include_image_language": "null"}
POSTER_MAX_BYTES = 5 * 1024 * 1024
POSTER_TYPES = frozenset({"image/jpeg", "image/png", "image/webp"})


class TmdbError(Exception):
    """TMDB could not answer (after retries). Callers degrade, never crash (§10.4 step 7)."""


class PosterDownloadError(TmdbError):
    """The poster could not be downloaded or was rejected (type, size)."""


class _Retryable(Exception):
    def __init__(self, status: int, retry_after_s: float | None = None) -> None:
        super().__init__(f"TMDB answered {status}")
        self.status = status
        self.retry_after_s = retry_after_s


class RateLimiter:
    """Thread-safe minimum spacing between request starts."""

    def __init__(
        self,
        min_interval_s: float = MIN_INTERVAL_S,
        *,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.min_interval_s = min_interval_s
        self._clock = clock
        self._sleep = sleep
        self._lock = threading.Lock()
        self._next = float("-inf")

    def wait(self) -> None:
        with self._lock:
            now = self._clock()
            if now < self._next:
                self._sleep(self._next - now)
                now = self._next
            self._next = now + self.min_interval_s


@dataclass(frozen=True)
class TmdbCandidate:
    tmdb_id: int
    title: str
    original_title: str | None
    release_date: date | None

    @property
    def year(self) -> int | None:
        return self.release_date.year if self.release_date else None


@dataclass(frozen=True)
class TmdbMovie:
    tmdb_id: int
    title: str
    original_title: str | None
    overview: str | None
    runtime_min: int | None
    genres: tuple[str, ...]
    release_date: date | None
    poster_path: str | None  # handed to the image step (P1-23); never stored
    backdrop_path: str | None = None  # likewise, for the backdrop
    #: The lookup of borrowed art failed: a missing path here does not mean "TMDB has none".
    art_failed: bool = False


@dataclass(frozen=True)
class TmdbConfiguration:
    image_base_url: str
    fetched_at: datetime

    def is_fresh(self, now: datetime) -> bool:
        return now - self.fetched_at < CONFIG_MAX_AGE


def _date(value: Any) -> date | None:
    try:
        return date.fromisoformat(value) if isinstance(value, str) and value else None
    except ValueError:
        return None


def _str(value: Any) -> str | None:
    return value.strip() or None if isinstance(value, str) else None


def _backdrop_path(data: Mapping[str, Any]) -> str | None:
    """TMDB's default backdrop, unless it is known to be too narrow to look sharp and TMDB has
    a textless one that is wide enough: then the one nearest the widest stored copy, as a 4K
    original gains nothing and may be over the download limit (ties: best rated, then the
    path, so the choice is stable). Details without a usable ``images`` block keep the default."""
    default = _str(data.get("backdrop_path"))
    images = data.get("images")
    listed = images.get("backdrops") if isinstance(images, dict) else None
    widths: dict[str, int] = {}
    ratings: dict[str, float] = {}
    for item in listed if isinstance(listed, list) else []:
        if not isinstance(item, dict) or item.get("iso_639_1"):
            continue
        path, width = _str(item.get("file_path")), item.get("width")
        rating = item.get("vote_average")
        if path and isinstance(width, int):
            widths[path] = width
            ratings[path] = float(rating) if isinstance(rating, int | float) else 0.0
    if default is not None and widths.get(default, SHARP_BACKDROP_WIDTH) >= SHARP_BACKDROP_WIDTH:
        return default
    sharp = [path for path, width in widths.items() if width >= SHARP_BACKDROP_WIDTH]
    if not sharp:
        return default
    full = max(BACKDROP_WIDTHS)
    return min(sharp, key=lambda p: (-min(widths[p], full), widths[p], -ratings[p], p))


class TmdbClient:
    def __init__(
        self,
        api_key: str,
        *,
        transport: httpx.BaseTransport | None = None,
        limiter: RateLimiter | None = None,
        sleep: Callable[[float], None] = time.sleep,
        rng: random.Random | None = None,
        logger: FilteringBoundLogger | None = None,
        language: str = "en-US",
        region: str = "PK",
        series_art: Mapping[int, int] | None = None,
    ) -> None:
        key = api_key.strip()
        if not key:
            raise ValueError("TMDB_API_KEY is empty")
        headers = {"Accept": "application/json"}
        self._params: dict[str, str] = {"language": language}
        if key.startswith("eyJ"):  # v4 read access token (JWT)
            headers["Authorization"] = f"Bearer {key}"
        else:  # v3 API key
            self._params["api_key"] = key
        self.region = region
        #: Film ``tmdbId`` → TMDB TV series whose art stands in while the film has none
        #: (``series_art_id`` in aliases.yml).
        self.series_art = dict(series_art or {})
        self._client = httpx.Client(
            base_url=API_BASE, headers=headers, timeout=TIMEOUT_S, transport=transport
        )
        # Posters come from TMDB's image CDN through a separate client that carries no
        # credentials (the API key is never sent to the CDN), sharing the same 5 req/s limit.
        self._images = httpx.Client(timeout=TIMEOUT_S, transport=transport, follow_redirects=True)
        self.limiter = limiter or RateLimiter(sleep=sleep)
        self._sleep = sleep
        self._rng = rng or random.Random()  # noqa: S311 (jitter, not security)
        self._log = logger or get_logger()
        self._config: TmdbConfiguration | None = None
        self.calls = 0

    # --- lifecycle --------------------------------------------------------------------

    def close(self) -> None:
        self._client.close()
        self._images.close()

    def __enter__(self) -> Self:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        self.close()

    # --- transport ----------------------------------------------------------------------

    def _wait(self, state: RetryCallState) -> float:
        exc = state.outcome.exception() if state.outcome else None
        if isinstance(exc, _Retryable) and exc.retry_after_s is not None:
            return min(exc.retry_after_s, RETRY_AFTER_MAX_S)
        return float(2 ** (state.attempt_number - 1)) + self._rng.uniform(0, 0.5)

    def _get(self, path: str, params: Mapping[str, str] | None = None) -> Any:
        retrying = Retrying(
            stop=stop_after_attempt(ATTEMPTS),
            wait=self._wait,
            retry=retry_if_exception(
                lambda e: isinstance(e, _Retryable | httpx.TimeoutException | httpx.TransportError)
            ),
            sleep=self._sleep,
            reraise=True,
        )
        try:
            for attempt in retrying:
                with attempt:
                    return self._send(path, params)
        except (_Retryable, httpx.HTTPError) as exc:
            raise TmdbError(f"TMDB {path} failed: {exc}") from exc
        raise AssertionError("unreachable")  # pragma: no cover

    def _send(self, path: str, params: Mapping[str, str] | None) -> Any:
        self.limiter.wait()
        self.calls += 1
        started = time.monotonic()
        try:
            resp = self._client.get(path, params={**self._params, **(params or {})})
        except httpx.HTTPError as exc:
            self._log.warning("tmdb.error", url_path=path, error=type(exc).__name__)
            raise
        self._log.info(
            "tmdb.request",
            url_path=path,
            status=resp.status_code,
            durationMs=round((time.monotonic() - started) * 1000),
        )
        if resp.status_code == 429 or resp.status_code >= 500:
            raise _Retryable(resp.status_code, parse_retry_after(resp.headers.get("retry-after")))
        if resp.status_code != 200:
            raise TmdbError(f"TMDB {path} answered {resp.status_code}")
        try:
            return resp.json()
        except ValueError as exc:
            raise TmdbError(f"TMDB {path} returned invalid JSON") from exc

    # --- API ------------------------------------------------------------------------------

    def search_movie(self, query: str, year: int | None = None) -> list[TmdbCandidate]:
        params = {"query": query, "include_adult": "false", "region": self.region}
        if year:
            params["year"] = str(year)
        data = self._get("/search/movie", params)
        results = data.get("results") if isinstance(data, dict) else None
        if not isinstance(results, list):
            raise TmdbError("TMDB /search/movie: no results list")
        out = []
        for item in results:
            if (
                isinstance(item, dict)
                and isinstance(item.get("id"), int)
                and _str(item.get("title"))
            ):
                out.append(
                    TmdbCandidate(
                        tmdb_id=item["id"],
                        title=item["title"].strip(),
                        original_title=_str(item.get("original_title")),
                        release_date=_date(item.get("release_date")),
                    )
                )
        return out

    def movie_details(self, tmdb_id: int) -> TmdbMovie:
        data = self._get(f"/movie/{tmdb_id}", ART_PARAMS)
        if not isinstance(data, dict) or data.get("id") != tmdb_id:
            raise TmdbError(f"TMDB /movie/{tmdb_id}: unexpected payload")
        runtime = data.get("runtime")
        genres = tuple(
            g["name"]
            for g in data.get("genres") or []
            if isinstance(g, dict) and _str(g.get("name"))
        )
        movie = TmdbMovie(
            tmdb_id=tmdb_id,
            title=_str(data.get("title")) or "",
            original_title=_str(data.get("original_title")),
            overview=_str(data.get("overview")),
            runtime_min=runtime if isinstance(runtime, int) and runtime > 0 else None,
            genres=genres,
            release_date=_date(data.get("release_date")),
            poster_path=_str(data.get("poster_path")),
            backdrop_path=_backdrop_path(data),
        )
        return self._with_series_art(movie)

    def _with_series_art(self, movie: TmdbMovie) -> TmdbMovie:
        """The film's own art always wins; its series fills in only what is missing. When the
        series cannot be read, ``art_failed`` says so: the film keeps the art it has."""
        series_id = self.series_art.get(movie.tmdb_id)
        if series_id is None or (movie.poster_path and movie.backdrop_path):
            return movie
        try:
            data = self._get(f"/tv/{series_id}", ART_PARAMS)
        except TmdbError as exc:  # art only: never fail the match for it
            self._log.warning("tmdb.series_art_failed", tmdbId=movie.tmdb_id, error=str(exc))
            return replace(movie, art_failed=True)
        if not isinstance(data, dict) or data.get("id") != series_id:
            self._log.warning("tmdb.series_art_failed", tmdbId=movie.tmdb_id, error="payload")
            return replace(movie, art_failed=True)
        return replace(
            movie,
            poster_path=movie.poster_path or _str(data.get("poster_path")),
            backdrop_path=movie.backdrop_path or _backdrop_path(data),
        )

    def configuration(
        self, *, cached: TmdbConfiguration | None = None, now: datetime | None = None
    ) -> TmdbConfiguration:
        """The image base URL: a cached copy younger than 7 days, else at most one fetch
        per run; on failure the documented default ``https://image.tmdb.org/t/p/``."""
        moment = now or datetime.now(UTC)
        if cached is not None and cached.is_fresh(moment):
            return cached
        if self._config is None:
            try:
                data = self._get("/configuration")
                base = _str(((data or {}).get("images") or {}).get("secure_base_url"))
            except TmdbError as exc:
                self._log.warning("tmdb.configuration_fallback", error=str(exc))
                base = None
            self._config = TmdbConfiguration(base or DEFAULT_IMAGE_BASE, moment)
        return self._config

    def download_poster(self, image_base_url: str, poster_path: str) -> bytes:
        """The `w780` poster bytes (plan §10.3 step 5a.1): TMDB throttle, 10 s timeout,
        JPEG/PNG/WebP only, aborted above 5 MB (Content-Length and while streaming)."""
        return self._download_image(image_base_url, poster_path, POSTER_SIZE, "poster")

    def download_backdrop(self, image_base_url: str, backdrop_path: str) -> bytes:
        """The `original` backdrop bytes, with the same checks as a poster; when the original
        is refused, the `w1280` one (a second TMDB call)."""
        try:
            return self._download_image(image_base_url, backdrop_path, BACKDROP_SIZE, "backdrop")
        except PosterDownloadError as exc:
            if not backdrop_path.startswith("/") or "/" in backdrop_path[1:]:
                raise
            self._log.info("tmdb.backdrop_fallback", reason=str(exc)[:200])
            return self._download_image(
                image_base_url, backdrop_path, BACKDROP_FALLBACK_SIZE, "backdrop"
            )

    def _download_image(self, image_base_url: str, path: str, size_name: str, what: str) -> bytes:
        if not path.startswith("/") or "/" in path[1:] or ".." in path:
            raise PosterDownloadError(f"unexpected {what} path {path!r}")
        url = image_base_url.rstrip("/") + "/" + size_name + path
        self.calls += 1
        return self._fetch_image(url, what, size_name + path)

    def download_external_poster(self, url: str, user_agent: str) -> bytes:
        """An owner-approved poster from a cinema's site (``poster_url`` in aliases.yml),
        with the same checks as a TMDB one. Never carries the TMDB key."""
        parts = httpx.URL(url)
        return self._fetch_image(url, "poster", parts.host + parts.path, {"User-Agent": user_agent})

    def _fetch_image(
        self, url: str, what: str, log_path: str, headers: Mapping[str, str] | None = None
    ) -> bytes:
        self.limiter.wait()
        try:
            with self._images.stream("GET", url, headers=headers) as resp:
                if resp.status_code != 200:
                    raise PosterDownloadError(f"{what} answered {resp.status_code}")
                ctype = resp.headers.get("content-type", "").split(";")[0].strip().lower()
                if ctype not in POSTER_TYPES:
                    raise PosterDownloadError(f"{what} content type {ctype or 'missing'}")
                length = resp.headers.get("content-length")
                if length is not None and length.isdigit() and int(length) > POSTER_MAX_BYTES:
                    raise PosterDownloadError(f"{what} is {length} bytes (max {POSTER_MAX_BYTES})")
                chunks: list[bytes] = []
                size = 0
                for chunk in resp.iter_bytes():
                    size += len(chunk)
                    if size > POSTER_MAX_BYTES:
                        raise PosterDownloadError(f"{what} exceeds {POSTER_MAX_BYTES} bytes")
                    chunks.append(chunk)
        except httpx.HTTPError as exc:
            raise PosterDownloadError(f"{what} download failed: {type(exc).__name__}") from exc
        self._log.info(f"tmdb.{what}", url_path=log_path, bytes=size)
        return b"".join(chunks)
