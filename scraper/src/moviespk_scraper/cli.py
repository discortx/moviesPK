"""Command line (plan P1-04)::

    python -m moviespk_scraper run --job {full|seats|canary|export} [--cinema ID]
                                   [--dry-run] [--offline FIXTURE_DIR] [--rebuild-images]

Exit codes: 0 = all ok, 1 = any cinema failed/blocked/drift, 2 = config or usage error.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from collections import Counter
from collections.abc import Callable, Sequence
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, TextIO

import httpx

from . import __version__
from .core.clock import PKT
from .core.config import CONFIG_DIR, CinemaConfig, ConfigError, load_config
from .core.excalibur import ExcaliburTransport
from .core.http import ScraperHttpClient
from .core.logging import configure_logging, get_logger
from .core.offline import FixtureTransport, captured_at
from .db import repositories as repo
from .db.client import DB, DatabaseUnavailableError, DbSettings, connect
from .models.contract import ScrapeRun
from .pipeline.canary import CanaryReport, run_canary
from .pipeline.match import Alias, AliasTable, Matcher, refresh_schedule
from .pipeline.normalize import NormalizedShowtime
from .pipeline.sync_cinemas import sync_cinemas
from .runner import CinemaResult, RunReport, Services, run_job, upload_cap_alert
from .services.alerts import Alerter, GitHubAlerter, PrintAlerter
from .services.export import count_documents, write_export
from .services.health import RunError, RunRecord, github_run_id, run_document
from .services.images import ImageStep
from .services.r2 import R2Bucket, R2Settings, R2Store, make_client
from .services.seat_compare import compare_exports
from .services.seat_report import coverage
from .services.tmdb import TmdbClient

JOBS = ("full", "seats", "canary", "export")
IMPLEMENTED_JOBS = ("full", "canary", "export")
OFFLINE_USER_AGENT = "MoviesPKBot/1.0 (+offline fixtures)"
SAMPLE_ROWS = 5

EXIT_OK, EXIT_CINEMA_FAILED, EXIT_CONFIG = 0, 1, 2


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="moviespk_scraper",
        description="MoviesPK scraper: collects cinema showtimes into MongoDB.",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    sub = parser.add_subparsers(dest="command", required=True)
    run = sub.add_parser("run", help="run a job")
    run.add_argument("--job", choices=JOBS, required=True, help="job to run")
    run.add_argument("--cinema", help="run only this cinema id")
    run.add_argument(
        "--dry-run",
        action="store_true",
        help="run everything except DB writes, R2 writes and issue posting; print a summary",
    )
    run.add_argument(
        "--offline",
        type=Path,
        metavar="FIXTURE_DIR",
        help="serve HTTP from a saved fixture directory instead of the network",
    )
    run.add_argument(
        "--rebuild-images",
        action="store_true",
        help="ignore the unchanged-poster shortcut (manual recovery only)",
    )
    run.add_argument(
        "--debug-dir",
        type=Path,
        default=Path("debug"),
        help="where raw payloads are kept when parsing fails (uploaded as an artifact)",
    )
    run.add_argument(
        "--export-dir",
        type=Path,
        default=Path("export"),
        help="where --job export writes its files (uploaded as an artifact)",
    )
    run.add_argument(
        "--config-dir",
        type=Path,
        default=CONFIG_DIR,
        help="directory with cinemas.yml, cities.yml and aliases.yml (default: scraper/config)",
    )
    return parser


def _error(message: str) -> int:
    print(f"error: {message}", file=sys.stderr)
    return EXIT_CONFIG


def print_report(report: RunReport, out: TextIO) -> None:
    mode = "dry run" if report.dry_run else "run"
    out.write(f"{report.job} {mode} at {report.started_at.isoformat(timespec='seconds')}\n")
    for r in report.results:
        out.write(
            f"\n[{r.status}] {r.cinema_id}: {len(r.movies)} movies, "
            f"{len(r.normalized_showtimes)} valid showtimes, {r.invalid} invalid "
            f"({r.duration_s:.1f} s)\n"
        )
        if r.error:
            out.write(f"  error: {r.error}\n")
        if r.matches:
            counts = Counter(m.status for m in r.matches.values())
            out.write(
                f"  matches: {counts['matched']} matched, {counts['provisional']} provisional, "
                f"{counts['unmatched']} unmatched\n"
            )
            review = sorted(k for k, m in r.matches.items() if m.status != "matched")
            if review:
                out.write(f"  to review: {', '.join(review)}\n")
        for s in _samples(r):
            local = s.starts_at.astimezone(PKT).strftime("%Y-%m-%d %H:%M")
            hall = f" · {s.hall}" if s.hall else ""
            out.write(f"  {local} PKT  {s.movie_title}{hall} · {s.format} · {s.language}\n")
    for u in report.upcoming:
        out.write(
            f"\n[coming soon] {u.chain}: "
            + (u.error or f"{len(u.movies)} movies, {u.matched} matched")
            + "\n"
        )
        for m in sorted(u.movies, key=lambda m: m.release_date):
            out.write(f"  {m.release_date} {m.movie.title}\n")
    warned = [r.cinema_id for r in report.results if not r.ok and r.warning]
    failed = [r.cinema_id for r in report.results if not r.ok and not r.warning]
    ok = len(report.results) - len(warned) - len(failed)
    out.write(f"\n{ok} ok, {len(failed)} not ok")
    out.write(f" ({', '.join(failed)})" if failed else "")
    if warned:
        # The cinema's own site did not answer; its last good showtimes stay up.
        out.write(f", {len(warned)} warning: site down ({', '.join(warned)})")
    out.write("\n")


def _samples(result: CinemaResult) -> list[NormalizedShowtime]:
    return sorted(result.normalized_showtimes, key=lambda s: s.starts_at)[:SAMPLE_ROWS]


def _image_step(
    args: argparse.Namespace,
    db: DB | None,
    tmdb: TmdbClient | None,
    alerter: Alerter | None,
    local_posters: dict[str, str] | None = None,
    user_agent: str = "",
) -> ImageStep | None:
    """The poster step runs only on writing runs with TMDB and R2 configured. A dry run makes
    zero S3 calls (plan P1-23)."""
    if db is None or tmdb is None:
        return None
    settings = R2Settings.from_env()
    if settings is None:
        print(
            "note: posters skipped (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, "
            "R2_SECRET_ACCESS_KEY and R2_BUCKET must all be set)"
        )
        return None

    def cap_alert() -> None:
        if alerter is not None:
            alerter.raise_alert(upload_cap_alert(), datetime.now(UTC))

    return ImageStep(
        tmdb=tmdb,
        store=R2Store(make_client(settings), settings.bucket),
        db=db,
        rebuild=args.rebuild_images,
        on_cap_reached=cap_alert,
        local_posters=local_posters or {},
        user_agent=user_agent,
    )


def print_canary(report: CanaryReport, out: TextIO) -> None:
    for note in report.notes:
        out.write(f"  {note}\n")
    if report.storage_bytes is not None:
        out.write(f"  atlas storage: {report.storage_bytes / 1024 / 1024:.1f} MB\n")
    out.write(f"  new unmatched/provisional titles (24 h): {report.digest_titles}\n")
    m = report.maintenance
    if m is not None:
        if m.r2_bytes is not None:
            out.write(f"  r2: {m.r2_objects} objects, {m.r2_bytes / 1024 / 1024:.1f} MB\n")
        out.write(
            f"  tmdb purge: {m.purged_movies} movies, {m.purged_objects} objects"
            f"{'; orphans deleted: ' + str(m.orphans_deleted) if m.orphan_cleanup_ran else ''}\n"
        )
    for a in report.alerts:
        out.write(f"[alert] {a.cinema_id}: {a.type}: {a.summary}\n")
    for e in report.errors:
        out.write(f"[error] {e}\n")
    out.write(f"canary: {len(report.alerts)} alerts, {len(report.errors)} check errors\n")


def _canary_run_document(
    report: CanaryReport, started: datetime, finished: datetime
) -> dict[str, Any]:
    """The canary's own ``scrape_runs`` record (cinemaId ``canary``)."""
    errors = [RunError(a.type, f"{a.cinema_id}: {a.summary}") for a in report.alerts]
    errors += [RunError("check", e) for e in report.errors]
    record = RunRecord(
        job="canary",
        cinema_id="canary",
        started_at=started,
        finished_at=finished,
        status="ok" if not errors else "partial",
        counts={},
        errors=errors,
        github_run_id=github_run_id(),
    )
    doc = run_document(record)
    if report.storage_bytes is not None:
        doc["storageBytes"] = report.storage_bytes
    if report.maintenance is not None:
        doc["maintenance"] = report.maintenance.as_document()
    ScrapeRun.model_validate({k: v for k, v in doc.items() if k != "expireAt"})
    return doc


def _canary(
    args: argparse.Namespace,
    cinemas: list[CinemaConfig],
    user_agent: str,
    transport: httpx.BaseTransport | None,
    sleep: Callable[[float], None],
    now: datetime | None,
) -> int:
    """``--job canary`` (P2-03). A dry run reads the database when it is configured but
    writes nothing and posts no issues."""
    if args.offline is not None and not args.dry_run:
        return _error("--offline runs are always --dry-run (fixtures are never written)")
    db_client = None
    db = None
    has_db = bool(os.environ.get("MONGODB_URI_SCRAPER", "").strip())
    if args.offline is None and (has_db or not args.dry_run):
        try:
            db_client, db = connect(DbSettings.from_env())
        except DatabaseUnavailableError as exc:
            if not args.dry_run:
                return _error(str(exc))
            print(f"note: database checks skipped ({exc})")
    alerter: Alerter | None
    if args.dry_run:
        alerter = PrintAlerter()
    else:
        alerter = GitHubAlerter.from_env()
        if alerter is None:
            print("note: alerts not posted (GITHUB_TOKEN or GITHUB_REPOSITORY not set)")
    started = now or datetime.now(UTC)
    r2 = R2Settings.from_env() if args.offline is None else None
    bucket = R2Bucket(make_client(r2), r2.bucket) if r2 is not None else None
    try:
        with ScraperHttpClient(user_agent, transport=transport, sleep=sleep) as http:
            report = run_canary(
                http,
                cinemas,
                db=db,
                alerter=alerter,
                now=started,
                log=get_logger(),
                dry_run=args.dry_run,
                debug_dir=args.debug_dir,
                bucket=bucket,
            )
        if db is not None and not args.dry_run:
            db[repo.SCRAPE_RUNS].insert_one(
                _canary_run_document(report, started, datetime.now(UTC))
            )
    finally:
        if db_client is not None:
            db_client.close()
        if isinstance(alerter, GitHubAlerter):
            alerter.close()
    print_canary(report, sys.stdout)
    return report.exit_code


def _export(args: argparse.Namespace) -> int:
    """``--job export`` (P2-05): reads the database, writes files; a dry run only counts."""
    if args.offline is not None:
        return _error("--job export reads the database; --offline does not apply")
    try:
        client, db = connect(DbSettings.from_env())
    except DatabaseUnavailableError as exc:
        return _error(str(exc))
    try:
        if args.dry_run:
            for name, count in count_documents(db).items():
                print(f"{name}: {count} documents (dry run: nothing written)")
            return EXIT_OK
        manifest = write_export(db, args.export_dir, datetime.now(UTC))
    finally:
        client.close()
    for name, entry in manifest["collections"].items():
        print(f"{name}: {entry['count']} documents → {args.export_dir / entry['file']}")
    print(f"manifest: {args.export_dir / 'manifest.json'} (schema {manifest['schemaVersion']})")
    return EXIT_OK


def main(argv: Sequence[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.job not in IMPLEMENTED_JOBS:
        return _error(f"job {args.job!r} is not implemented yet")
    try:
        config = load_config(args.config_dir)
    except ConfigError as exc:
        return _error(str(exc))
    if args.job == "export":
        return _export(args)

    if os.environ.get("MOVIESPK_SEATS_ENABLED") != "true":
        config = replace(
            config,
            cinemas=tuple(c.model_copy(update={"seats_allowed": False}) for c in config.cinemas),
        )
    if args.cinema:
        try:
            cinemas = [config.cinema(args.cinema)]
        except KeyError:
            return _error(f"unknown cinema {args.cinema!r}")
        if not cinemas[0].enabled and not args.dry_run:
            return _error(f"cinema {args.cinema!r} is disabled; only --dry-run may run it")
    else:
        cinemas = list(config.enabled_cinemas)
        if not cinemas:
            print("no enabled cinemas; nothing to do")
            return EXIT_OK

    transport: httpx.BaseTransport | None = None
    now = None
    user_agent = os.environ.get("SCRAPER_USER_AGENT", "").strip()
    sleep = time.sleep
    if args.offline is not None:
        try:
            transport = FixtureTransport(args.offline)
            now = captured_at(args.offline)
        except (OSError, ValueError, KeyError) as exc:
            return _error(f"cannot load fixtures from {args.offline}: {exc}")
        user_agent = user_agent or OFFLINE_USER_AGENT
        sleep = lambda _s: None  # noqa: E731 (fixtures need no politeness delay)
    elif not user_agent:
        return _error("set SCRAPER_USER_AGENT (MoviesPKBot/1.0 (+<repo URL>; <contact email>))")
    elif root := os.environ.get("MOVIESPK_EXCALIBUR_DIR", "").strip():
        try:
            transport = ExcaliburTransport(Path(root))
        except (OSError, ValueError) as exc:
            return _error(f"Invalid MOVIESPK_EXCALIBUR_DIR ({exc})")
        print("Cinema listings: Excalibur direct HTTP", file=sys.stderr)

    configure_logging(os.environ.get("LOG_LEVEL", "INFO"), stream=sys.stderr)
    if args.job == "canary":
        return _canary(args, cinemas, user_agent, transport, sleep, now)
    tmdb_key = os.environ.get("TMDB_API_KEY", "").strip()
    # Offline runs never reach the network, TMDB included; aliases still apply.
    tmdb = (
        TmdbClient(tmdb_key, series_art=config.series_art)
        if tmdb_key and args.offline is None
        else None
    )
    db_client = None
    db = None
    stored_aliases: list[Alias] = []
    refresh_due = None
    if not args.dry_run:
        if args.offline is not None:
            return _error("--offline runs are always --dry-run (fixtures are never written)")
        try:
            db_client, db = connect(DbSettings.from_env())
        except DatabaseUnavailableError as exc:
            return _error(str(exc))
        stored_aliases = [Alias.from_document(d) for d in repo.load_aliases(db)]
        refresh_due = refresh_schedule(
            repo.tmdb_refresh_times(db), datetime.now(UTC), repo.tmdb_ids_missing_art(db)
        )
        sync = sync_cinemas(db, config.cinemas, datetime.now(UTC))
        print(f"cinemas synced: {sync.upserted} from cinemas.yml, {sync.disabled_missing} disabled")
    aliases = AliasTable(
        manual=[Alias.from_config(a) for a in config.aliases], stored=stored_aliases
    )
    alerter: Alerter | None
    if args.dry_run:
        alerter = PrintAlerter()
    else:
        alerter = GitHubAlerter.from_env()
        if alerter is None:
            print("note: alerts not posted (GITHUB_TOKEN or GITHUB_REPOSITORY not set)")
    images = _image_step(args, db, tmdb, alerter, config.local_posters, user_agent)
    services = Services(
        matcher=Matcher(tmdb, aliases, refresh_due=refresh_due),
        db=db,
        alerter=alerter,
        images=images,
    )
    try:
        with ScraperHttpClient(user_agent, transport=transport, sleep=sleep) as http:
            report = run_job(
                http,
                args.job,
                cinemas,
                dry_run=args.dry_run,
                clock=time.monotonic,
                debug_dir=args.debug_dir,
                now=now,
                services=services,
                upcoming=args.offline is None,  # a fixture holds one cinema's own pages
            )
    finally:
        if tmdb is not None:
            tmdb.close()
        if db_client is not None:
            db_client.close()
        if isinstance(alerter, GitHubAlerter):
            alerter.close()
    if tmdb is None:
        reason = "offline run" if args.offline is not None else "TMDB_API_KEY not set"
        print(f"note: TMDB matching skipped ({reason}); only aliases were applied")
    seat_file = os.environ.get("MOVIESPK_SEAT_REPORT")
    if seat_file and any(c.seats_allowed for c in cinemas):
        private_report = coverage(report, cinemas)
        export_dir = os.environ.get("MOVIESPK_SEAT_EXPORT_DIR")
        if export_dir and args.offline is None:
            private_report["partners"] = compare_exports(
                private_report,
                args.config_dir / "seat-providers.yml",
                Path(export_dir),
                datetime.now(UTC),
            )
        Path(seat_file).write_text(json.dumps(private_report), encoding="utf-8")
    print_report(report, sys.stdout)
    return report.exit_code
