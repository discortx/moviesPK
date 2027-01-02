"""Job runner (plan §10.3, P1-04): runs one job over the selected cinemas.

* at most 3 cinemas in parallel (threads), sequential work within one cinema;
* each cinema gets its own 10-minute budget and logger, and shares the run's HTTP client
  (per-host throttle, robots cache and circuit breaker are per run);
* a cinema's error becomes its run status through :func:`run_status_for`; one cinema's
  failure never stops the others.

Steps not yet built: images (P1-23), health and alerts (P1-12/P1-13). A dry run (no
database) stops after matching; a writing run also upserts and reconciles.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

from structlog.typing import FilteringBoundLogger

from .adapters import registry
from .adapters.base import RawMovie, RawShowtime, RunContext
from .core.circuit_breaker import CinemaBudget
from .core.config import CinemaConfig
from .core.errors import run_status_for
from .core.http import ScraperHttpClient
from .core.logging import get_logger
from .db import repositories as repo
from .db.client import DB
from .models.vocab import Job, RunStatus
from .pipeline.availability import observations
from .pipeline.match import Matcher, MatchResult
from .pipeline.normalize import (
    NormalizedMovie,
    NormalizedShowtime,
    normalize_movie,
    normalize_showtime,
)
from .pipeline.reconcile import MEDIAN_RUNS, guard_reason, reconcile
from .pipeline.upcoming import UpcomingResult, run_upcoming
from .pipeline.upsert import UpsertCounts, upsert_cinema
from .pipeline.validate import validate
from .services.alerts import Alert, Alerter, run_url
from .services.health import RunError, RunRecord, github_run_id, last_success, record_run
from .services.images import ImageStep
from .services.r2 import MAX_UPLOADS_PER_RUN

MAX_PARALLEL_CINEMAS = 3
#: Showtimes from today to today + 14 (PKT). Matches the API's and the web's range
#: (api/src/lib/params.ts MAX_DAYS_AHEAD, web DateTabs DAYS_AHEAD); widened from 7 on
#: 2026-12-16 because Cinepax, Nueplex and Universal publish two weeks or more ahead.
SHOWTIME_DAYS = 14
#: Blocked this many full runs in a row → the alert says to drop the cinema (P2-07).
BLOCKED_DROP_AFTER = 3
#: The cinema's own site was down (robots.txt or pages unreachable, 5xx, timeouts) for
#: fewer runs in a row than this: a warning, not a failed job. The last good showtimes stay
#: on the site with their "Last updated" note. At this many runs in a row the job fails.
SITE_DOWN_FAIL_AFTER = 3
#: Errors that mean the cinema's site did not answer, as opposed to a refusal (robots.txt
#: disallow, 403/429), a layout change (drift) or a bug on our side.
SITE_DOWN_ERRORS = frozenset(
    {
        "RobotsUnavailableError",
        "RetryableStatusError",
        "ConnectError",
        "ConnectTimeout",
        "ReadTimeout",
        "WriteTimeout",
        "PoolTimeout",
        "ReadError",
        "RemoteProtocolError",
    }
)


@dataclass
class CinemaResult:
    cinema_id: str
    status: RunStatus
    movies: list[RawMovie] = field(default_factory=list)
    showtimes: list[RawShowtime] = field(default_factory=list)
    normalized_movies: list[NormalizedMovie] = field(default_factory=list)
    normalized_showtimes: list[NormalizedShowtime] = field(default_factory=list)
    seat_records: list[dict[str, object]] = field(default_factory=list)
    stored_keys: dict[str, str] = field(default_factory=dict)
    invalid: int = 0
    matches: dict[str, MatchResult] = field(default_factory=dict)  # by title key
    upserted: int = 0
    cancelled: int = 0
    images_uploaded: int = 0
    images_failed: int = 0
    error: str | None = None
    error_type: str | None = None
    duration_s: float = 0.0
    #: Runs in a row (this one included) with this status; 0 when not known (dry run).
    streak: int = 0
    #: ok only because nothing is listed and nothing is upcoming (§8.4): it writes nothing,
    #: and it closes no alert (it does not show that the scraper works).
    nothing_listed: bool = False
    #: Things worth a person's look that are not failures (e.g. a seat marker on a show link).
    observations: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return self.status in ("ok", "partial")

    @property
    def site_down(self) -> bool:
        """Failed or blocked only because the cinema's own site did not answer."""
        if self.status == "failed" and self.error_type == "CircuitOpenError":
            return True  # opened by 5xx/timeouts; opened by 403/429 it is "blocked"
        return self.status in ("failed", "blocked") and self.error_type in SITE_DOWN_ERRORS

    @property
    def warning(self) -> bool:
        """Not ok, but not a reason to fail the job: the site is down, and not for long."""
        return self.site_down and self.streak < SITE_DOWN_FAIL_AFTER


@dataclass
class RunReport:
    job: Job
    dry_run: bool
    started_at: datetime
    results: list[CinemaResult]
    #: The chains' coming-soon lists. Never part of ``exit_code``: showtimes are the job.
    upcoming: list[UpcomingResult] = field(default_factory=list)

    @property
    def exit_code(self) -> int:
        """0 = every cinema ok/partial, or down on its own side for fewer than
        ``SITE_DOWN_FAIL_AFTER`` runs in a row; 1 = any other failed, blocked or drift
        (plan §10.3). A red job then means something for us to fix."""
        return 0 if all(r.ok or r.warning for r in self.results) else 1


@dataclass(frozen=True)
class Services:
    """Run-wide services shared by every cinema (one TMDB client and matcher per run)."""

    matcher: Matcher = field(default_factory=lambda: Matcher(None))
    #: The database to write to; ``None`` for a dry run (nothing is written).
    db: DB | None = None
    #: Where alerts go (GitHub Issues, or printed on a dry run); ``None`` = no alerts.
    alerter: Alerter | None = None
    #: The poster step (writing runs with TMDB and R2 configured); ``None`` = no images.
    images: ImageStep | None = None


def _match_all(
    services: Services,
    cinema: CinemaConfig,
    movies: list[NormalizedMovie],
    showtimes: list[NormalizedShowtime],
) -> dict[str, MatchResult]:
    """Match every listed movie, plus any showtime title without a movie entry."""
    by_key = {m.title_key: m for m in movies}
    for show in showtimes:
        if show.title_key not in by_key:
            by_key[show.title_key] = NormalizedMovie(
                title=show.movie_title,
                title_key=show.title_key,
                local_key=show.movie_local_key,
                original_title=None,
                runtime_min=None,
                genres=(),
                languages=(),
                synopsis=None,
                release_date=None,
                year=None,
                certification=None,
            )
    return {key: services.matcher.match(m, cinema.id) for key, m in by_key.items()}


def _run_full(ctx: RunContext, cinema: CinemaConfig, services: Services) -> CinemaResult:
    adapter = registry.get_adapter(cinema.adapter)
    movies = adapter.list_movies(ctx, cinema)
    showtimes = adapter.list_showtimes(ctx, cinema, days=SHOWTIME_DAYS)
    checked = validate(
        [normalize_movie(m, ctx.log) for m in movies],
        [normalize_showtime(s, ctx.log) for s in showtimes],
        now=ctx.now,
        log=ctx.log,
    )
    result = CinemaResult(
        cinema.id,
        "ok",
        movies=movies,
        showtimes=showtimes,
        normalized_movies=checked.movies,
        normalized_showtimes=checked.showtimes,
        invalid=checked.invalid,
    )
    if checked.failed:
        result.status = "failed"
        result.error_type = "InvalidRate"
        result.error = (
            f"{checked.invalid} of {checked.total} showtimes invalid "
            f"({checked.invalid_rate:.0%} > {checked.max_invalid_rate:.0%}): "
            + ", ".join(f"{k} x{v}" for k, v in checked.reasons.most_common(3))
        )
        return result
    history = (
        repo.recent_ok_showtime_counts(services.db, cinema.id, MEDIAN_RUNS)
        if services.db is not None
        else []
    )
    upcoming = (
        repo.upcoming_showtime_count(services.db, cinema.id, ctx.now)
        if services.db is not None
        else None
    )
    last_listed = (
        repo.last_success_at(services.db, cinema.id, "full") if services.db is not None else None
    )
    reason = guard_reason(
        len(checked.showtimes),
        history,
        upcoming,
        ctx.now - last_listed if last_listed is not None else None,
        confirmed_empty=ctx.listing_confirmed_empty,
    )
    if reason is not None:  # zero-result / median guard: nothing is written (§8.4)
        result.status = "failed"
        result.error_type = "ZeroResult" if "zero result" in reason else "MedianGuard"
        result.error = reason
        return result
    if not checked.showtimes:  # nothing listed and nothing upcoming: ok, nothing to write
        ctx.log.info("guard.nothing_listed", phase="guard", confirmed=ctx.listing_confirmed_empty)
        result.nothing_listed = True
        return result
    result.seat_records = observations(ctx, cinema, checked.showtimes)
    result.matches = _match_all(services, cinema, checked.movies, checked.showtimes)
    if services.db is not None:
        counts = upsert_cinema(
            services.db, cinema, checked.movies, checked.showtimes, result.matches, ctx.now
        )
        result.upserted = counts.showtimes
        result.stored_keys = {k: v.key for k, v in counts.stored.items()}
        # Only a link made from the session id names one show; other chains share theirs.
        one_show_links = "{sessionId}" in (cinema.booking_url_template or "")
        # Reconcile only an ok run, and only up to the latest show this run saw.
        rec = reconcile(
            services.db,
            cinema.id,
            counts.showtime_ids,
            now=ctx.now,
            until=max(s.starts_at for s in checked.showtimes),
            session_urls={s.booking_url for s in checked.showtimes if s.booking_url}
            if one_show_links
            else (),
        )
        result.cancelled = rec.cancelled
        if services.images is not None:
            _run_images(services.images, result, counts, ctx)
        ctx.log.info(
            "upsert.done",
            phase="upsert",
            movies=counts.movies,
            showtimes=counts.showtimes,
            aliases=counts.aliases,
            relinked=counts.relinked,
            missed=rec.missed,
            cancelled=rec.cancelled,
        )
    return result


def _run_images(
    images: ImageStep, result: CinemaResult, counts: UpsertCounts, ctx: RunContext
) -> None:
    """Posters for matched movies that have none, or none with a phone copy yet, were refreshed
    from TMDB this run, or on --rebuild-images (plan §10.3 step 5a); backdrops on the same terms,
    with "not checked yet" in place of "has none" (a movie TMDB has no backdrop for is not asked
    every run), and also when there is none and the film may borrow its TV series' art
    (``series_art_id``).
    A film TMDB does not have gets its approved poster, if one is set (``poster_url``).
    Failures are counted, never raised."""
    for key, match in result.matches.items():
        stored = counts.stored.get(key)
        url = images.local_posters.get(match.local_key or "")
        if match.status == "unmatched" and stored is not None and url is not None:
            if not stored.poster_phone or images.rebuild:
                local_outcome, puts = images.local_poster_for(
                    str(stored.id), url, stored.poster_key, ctx.now, has_phone=stored.poster_phone
                )
                result.images_uploaded += puts
                result.images_failed += local_outcome == "failed"
            continue
        if match.status != "matched" or match.tmdb_id is None or stored is None:
            continue
        movie_id, tmdb_id = str(stored.id), match.tmdb_id
        refresh = match.details is not None or images.rebuild
        outcomes: list[tuple[str, int]] = []
        if not stored.poster_phone or refresh:  # no poster, or one without its phone copy
            outcomes.append(
                images.poster_for(
                    movie_id,
                    tmdb_id,
                    match.poster_path,
                    stored.poster_key,
                    ctx.now,
                    has_phone=stored.poster_phone,
                )
            )
        no_phone = stored.backdrop_key is not None and not stored.backdrop_phone
        borrow = stored.backdrop_key is None and tmdb_id in images.tmdb.series_art
        if not stored.backdrop_checked or refresh or no_phone or borrow:
            outcomes.append(
                images.backdrop_for(
                    movie_id,
                    tmdb_id,
                    match.details,
                    stored.backdrop_key,
                    ctx.now,
                    has_phone=stored.backdrop_phone,
                )
            )
        for outcome, puts in outcomes:
            result.images_uploaded += puts
            if outcome == "failed":
                result.images_failed += 1


JOB_STEPS: dict[Job, Callable[[RunContext, CinemaConfig, Services], CinemaResult]] = {
    "full": _run_full
}


def run_cinema(
    http: ScraperHttpClient,
    job: Job,
    cinema: CinemaConfig,
    *,
    now: datetime,
    clock: Callable[[], float],
    log: FilteringBoundLogger | None = None,
    debug_dir: Path | None = None,
    services: Services | None = None,
) -> CinemaResult:
    log = (log or get_logger()).bind(job=job, cinemaId=cinema.id)
    budget = CinemaBudget(cinema.id, clock=clock)
    ctx = RunContext(http=http, job=job, now=now, log=log, budget=budget, debug_dir=debug_dir)
    log.info("cinema.start", phase="start")
    services = services or Services()
    started_at = datetime.now(UTC)
    try:
        result = JOB_STEPS[job](ctx, cinema, services)
    except Exception as exc:
        status = run_status_for(exc)
        log.warning("cinema.end", phase="end", status=status, error=type(exc).__name__)
        result = CinemaResult(
            cinema.id, status, error=f"{type(exc).__name__}: {exc}", error_type=type(exc).__name__
        )
    else:
        log.info(
            "cinema.end",
            phase="end",
            status=result.status,
            movies=len(result.movies),
            showtimes=len(result.showtimes),
        )
    result.duration_s = budget.elapsed_s
    observed = ctx.extra.get("observations")
    if isinstance(observed, list):
        result.observations = [str(o) for o in observed]
    _report_health(services, job, cinema, result, started_at, now, log)
    return result


def _report_health(
    services: Services,
    job: Job,
    cinema: CinemaConfig,
    result: CinemaResult,
    started_at: datetime,
    now: datetime,
    log: FilteringBoundLogger,
) -> None:
    """``scrape_runs`` + ``cinemas.health`` (writing runs only), then alerts (§18.1)."""
    previous_success = None
    blocked_runs = 0
    if services.db is not None:
        previous_success = last_success(services.db, cinema.id)
        record_run(
            services.db,
            RunRecord(
                job=job,
                cinema_id=cinema.id,
                started_at=started_at,
                finished_at=datetime.now(UTC),
                status=result.status,
                counts={
                    "movies": len(result.normalized_movies),
                    "showtimes": len(result.normalized_showtimes),
                    "upserted": result.upserted,
                    "invalid": result.invalid,
                    "cancelled": result.cancelled,
                    "imagesUploaded": result.images_uploaded,
                    "imagesFailed": result.images_failed,
                },
                errors=[RunError(result.error_type or "Error", result.error)]
                if result.error
                else [],
                github_run_id=github_run_id(),
            ),
        )
        if not result.ok:
            result.streak = repo.status_streak(services.db, cinema.id, job, result.status)
        if result.status == "blocked":
            blocked_runs = result.streak
    if services.alerter is None:
        return
    for observation in result.observations:
        # One issue per cinema and marker, ever (post_digest skips a title that exists,
        # open or closed); the canary closes digests after 7 days.
        services.alerter.post_digest(
            f"[digest] seat marker seen: {cinema.id}: {observation.split(' (')[0]}",
            (
                f"The {job} run saw `{observation}` on {cinema.name}'s show links "
                f"({now.isoformat()}). It may mark sold-out shows (P2-02 follow-up). Compare "
                "one such show with the cinema's booking page and record what it means in "
                "docs/cinema-investigation/vista.md."
            ),
        )
    if result.ok:
        if not result.nothing_listed:
            services.alerter.resolve(cinema.id, now)
    else:
        summary = result.error or result.status
        state = f"{result.status}:{result.error_type or 'Error'}"
        if blocked_runs >= BLOCKED_DROP_AFTER and result.site_down:
            # robots.txt did not answer (timeouts, 5xx): nothing was fetched (RFC 9309 treats
            # it as disallow-all), but the site did not refuse us either. Dropping a cinema
            # for an outage loses it for good, so this streak gets its own advice.
            summary += (
                f" Unreachable {blocked_runs} runs in a row (the site did not answer; not a "
                "refusal). Nothing is fetched while robots.txt is unreachable, and the last "
                "good showtimes stay up. Do not disable the cinema for this alone: follow the "
                "runbook section 'Blocked site', step 0. Never a proxy, VPS or IP rotation."
            )
            state += ":unreachable"
        elif blocked_runs >= BLOCKED_DROP_AFTER:
            # Plan P2-07: polite changes first; still blocked after 3 runs → drop the cinema.
            summary += (
                f" Blocked {blocked_runs} runs in a row: follow the runbook section "
                "'Blocked site' (slower delay, another allowed endpoint, fewer requests; "
                "otherwise enabled: false and record why). Never a proxy, VPS or IP rotation."
            )
            state += ":drop"
        services.alerter.raise_alert(
            Alert(
                cinema_id=cinema.id,
                type=result.status,
                summary=summary,
                state=state,
                run_url=run_url(),
                last_success=previous_success,
            ),
            now,
        )


def run_job(
    http: ScraperHttpClient,
    job: Job,
    cinemas: Sequence[CinemaConfig],
    *,
    dry_run: bool,
    clock: Callable[[], float],
    now: datetime | None = None,
    log: FilteringBoundLogger | None = None,
    debug_dir: Path | None = None,
    services: Services | None = None,
    upcoming: bool = True,
) -> RunReport:
    started = now or datetime.now(UTC)
    with ThreadPoolExecutor(max_workers=MAX_PARALLEL_CINEMAS) as pool:
        results = list(
            pool.map(
                lambda c: run_cinema(
                    http,
                    job,
                    c,
                    now=started,
                    clock=clock,
                    log=log,
                    debug_dir=debug_dir,
                    services=services,
                ),
                cinemas,
            )
        )
    if services is not None and job == "full":
        report_image_failures(services, [c.id for c in cinemas], started)
    announced: list[UpcomingResult] = []
    if upcoming and job == "full":
        announced = run_upcoming(
            http,
            cinemas,
            matcher=(services or Services()).matcher,
            db=services.db if services is not None else None,
            images=services.images if services is not None else None,
            now=started,
            clock=clock,
            log=log or get_logger(),
            debug_dir=debug_dir,
        )
        if services is not None and services.alerter is not None:
            report_upcoming(services.alerter, announced, started)
    return RunReport(
        job=job, dry_run=dry_run, started_at=started, results=results, upcoming=announced
    )


def report_upcoming(alerter: Alerter, results: Sequence[UpcomingResult], now: datetime) -> None:
    """``[alert] coming-soon-<chain>: upcoming``: the list could not be read for a reason on
    our side (the page changed, a bug). A site that did not answer already has its cinema's
    alert. Closed by the next run that reads the list."""
    for result in results:
        subject = f"coming-soon-{result.chain}"
        if result.error is None:
            alerter.resolve(subject, now, ("upcoming",))
        elif result.error_type not in SITE_DOWN_ERRORS | {"CircuitOpenError"}:
            alerter.raise_alert(
                Alert(
                    cinema_id=subject,
                    type="upcoming",
                    summary=f"{result.error} The chain's last coming-soon list stays up until "
                    "its dates pass; showtimes are not affected.",
                    state=f"upcoming:{result.error_type}",
                    run_url=run_url(),
                ),
                now,
            )


def upload_cap_alert() -> Alert:
    """``[alert] images: upload-cap``: the 200-uploads-per-run cap was hit (§18.1)."""
    return Alert(
        cinema_id="images",
        type="upload-cap",
        summary=f"The {MAX_UPLOADS_PER_RUN}-uploads-per-run cap was reached; "
        "remaining posters wait for the next run.",
        state="upload-cap",
        run_url=run_url(),
    )


def report_image_failures(services: Services, cinema_ids: Sequence[str], now: datetime) -> None:
    """``[alert] images: upload`` (§18.1): poster uploads failed for a cinema in this run
    and its previous one; closed by a run in which no cinema has two failing runs in a row.
    Only when the image step is configured (otherwise nothing is uploaded or judged)."""
    if services.db is None or services.alerter is None or services.images is None:
        return
    failing = []
    for cinema_id in cinema_ids:
        recent = repo.recent_image_failures(services.db, cinema_id, 2)
        if len(recent) == 2 and all(n > 0 for n in recent):
            failing.append(f"{cinema_id} ({recent[0]}, then {recent[1]} before)")
    if not failing:
        services.alerter.resolve("images", now, ("upload",))
        return
    services.alerter.raise_alert(
        Alert(
            cinema_id="images",
            type="upload",
            summary="Poster uploads failed in two consecutive runs: "
            + "; ".join(failing)
            + ". Movies keep their previous poster or the placeholder; see the run log "
            "(`images.failed`).",
            state="upload:" + ",".join(sorted(f.split(" ")[0] for f in failing)),
            run_url=run_url(),
        ),
        now,
    )
