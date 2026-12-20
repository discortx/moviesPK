"""The scraper's only HTTP client (plan §10.2, P1-01).

Every request goes through :meth:`ScraperHttpClient.get`, which in order:

1. checks robots.txt for the URL (robots fetched once per host per run, through this
   client); a disallowed URL raises :class:`RobotsDisallowedError` before any request, and
   an unreachable robots.txt (5xx / network failure) is tried again after 30 s and 90 s
   (``ROBOTS_RETRY_WAITS_S``) and, if still unreachable, raises
   :class:`RobotsUnavailableError` (run status ``blocked``). Nothing else on the host is
   requested while robots.txt is unknown;
2. waits for the host's slot (``min_delay_ms`` or a larger ``Crawl-delay``, plus jitter;
   one request in flight per host);
3. sends the GET with the descriptive User-Agent and per-run conditional headers;
4. retries timeouts, connection errors, 502/503/504 and short 429s (``core/retry.py``);
5. follows up to 5 redirects itself, re-checking robots.txt for every hop.

Identity rules: the User-Agent is the project's own (never a browser's); no cookies are
kept between runs; no login, CAPTCHA or paywall handling exists or may be added.
"""

from __future__ import annotations

import random
import threading
import time
from collections.abc import Callable, Mapping
from http.cookiejar import CookieJar, DefaultCookiePolicy
from types import TracebackType
from typing import Literal, Self
from urllib.parse import urljoin, urlsplit

import httpx
from structlog.typing import FilteringBoundLogger

from .circuit_breaker import CinemaBudget, CircuitBreaker
from .errors import (
    RateLimitedError,
    RetryableStatusError,
    RobotsUnavailableError,
    TooManyRedirectsError,
)
from .logging import get_logger, url_path
from .retry import RETRYABLE_STATUSES, parse_retry_after, retrying
from .robots import RobotsPolicy, robots_url
from .throttle import HostThrottle

DEFAULT_MIN_DELAY_MS = 1500
CONNECT_TIMEOUT_S = 10.0
READ_TIMEOUT_S = 30.0
MAX_REDIRECTS = 5

RobotsPolicyName = Literal["respect", "permission_granted"]

#: Waits before trying an unreachable robots.txt again (5xx or a network failure). A short
#: outage on the cinema's side then costs a couple of minutes, not the whole run. Still
#: unreachable after these: the host is treated as disallowed (RFC 9309 §2.3.1.4).
ROBOTS_RETRY_WAITS_S = (30.0, 90.0)


#: Request headers that belong to one host and are dropped on a cross-host redirect.
_HOST_BOUND = frozenset({"cookie", "authorization"})


def _host(url: str) -> str:
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        raise ValueError(f"absolute http(s) URL required: {url_path(url)}")
    return f"{parts.scheme}://{parts.netloc.lower()}"


class ScraperHttpClient:
    """One instance per run. Not shared between runs (robots and validators are per run)."""

    def __init__(
        self,
        user_agent: str,
        *,
        transport: httpx.BaseTransport | None = None,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
        rng: random.Random | None = None,
        logger: FilteringBoundLogger | None = None,
    ) -> None:
        if not user_agent.strip():
            raise ValueError("user agent must not be empty")
        self.user_agent = user_agent
        self._clock = clock
        self._sleep = sleep
        self._rng = rng or random.Random()  # noqa: S311 (jitter, not security)
        self._log = logger or get_logger()
        self._throttle = HostThrottle(clock=clock, sleep=sleep, rng=self._rng)
        #: Per-host circuit breaker for this run (plan §10.2).
        self.breaker = CircuitBreaker()
        #: Hosts whose cookies the shared client never stores or sends (``isolate_cookies``).
        self._cookie_policy = DefaultCookiePolicy()
        self._client = httpx.Client(
            headers={"User-Agent": user_agent},
            cookies=CookieJar(policy=self._cookie_policy),
            timeout=httpx.Timeout(READ_TIMEOUT_S, connect=CONNECT_TIMEOUT_S),
            follow_redirects=False,
            transport=transport,
        )
        self._robots: dict[str, RobotsPolicy] = {}
        self._robots_guard = threading.Lock()
        self._robots_locks: dict[str, threading.Lock] = {}
        # url -> (ETag, Last-Modified, response): conditional requests within this run only.
        self._validators: dict[str, tuple[str | None, str | None, httpx.Response]] = {}

    # --- lifecycle -------------------------------------------------------------------

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> Self:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        self.close()

    # --- robots ----------------------------------------------------------------------

    def robots_for(self, url: str, *, min_delay_ms: int = DEFAULT_MIN_DELAY_MS) -> RobotsPolicy:
        """The robots policy for the host of ``url``, fetched at most once per run."""
        host = _host(url)
        with self._robots_guard:
            lock = self._robots_locks.setdefault(host, threading.Lock())
        with lock:
            policy = self._robots.get(host)
            if policy is None:
                policy = self._fetch_robots(host, min_delay_ms)
                self._robots[host] = policy
            return policy

    def _fetch_robots(self, host: str, min_delay_ms: int) -> RobotsPolicy:
        policy = self._fetch_robots_once(host, min_delay_ms)
        for wait_s in ROBOTS_RETRY_WAITS_S:
            if not policy.blocked:
                break
            self._log.info("robots.retry", url_path="/robots.txt", wait_s=wait_s)
            self._sleep(wait_s + self._rng.uniform(0, 1))
            policy = self._fetch_robots_once(host, min_delay_ms)
        return policy

    def _fetch_robots_once(self, host: str, min_delay_ms: int) -> RobotsPolicy:
        target = robots_url(host)
        status: int | None
        body = ""
        start = self._clock()
        with self._throttle.slot(host, min_delay_ms):
            try:
                resp = self._client.get(target, follow_redirects=True)
                status, body = resp.status_code, resp.text
            except httpx.HTTPError as exc:
                status = None
                self._log.warning("robots.error", url_path="/robots.txt", error=type(exc).__name__)
        policy = RobotsPolicy.from_response(self.user_agent, status, body)
        self._log.info(
            "robots.fetched",
            url_path="/robots.txt",
            status=status,
            mode=policy.mode,
            durationMs=round((self._clock() - start) * 1000),
        )
        return policy

    def _check_robots(
        self,
        url: str,
        min_delay_ms: int,
        robots_policy: RobotsPolicyName,
        permission_ref: str | None,
    ) -> int:
        """Raise if ``url`` may not be fetched; return the delay to use for its host."""
        if robots_policy == "permission_granted":
            if not permission_ref:
                raise ValueError("robots_policy 'permission_granted' requires permission_ref")
            return min_delay_ms
        if robots_policy != "respect":
            raise ValueError(f"unsupported robots_policy: {robots_policy!r}")
        policy = self.robots_for(url, min_delay_ms=min_delay_ms)
        if policy.blocked:
            raise RobotsUnavailableError(url, self.user_agent)
        policy.check(url)
        return policy.effective_delay_ms(min_delay_ms)

    def isolate_cookies(self, base_url: str) -> None:
        """Never store or send the host's cookies through this shared client. For sites
        that keep a visitor's choice (a branch) in their session: cinemas run in parallel on
        one client, so each one keeps its own session cookie and passes it explicitly
        (``headers={"Cookie": ...}``). Cookies are never kept between runs in any case."""
        name = (urlsplit(base_url).hostname or "").lower()
        with self._robots_guard:
            blocked = set(self._cookie_policy.blocked_domains())
            blocked.update({name, "." + name})
            self._cookie_policy.set_blocked_domains(sorted(blocked))
        self._client.cookies.jar.clear_expired_cookies()
        for cookie in list(self._client.cookies.jar):
            domain = cookie.domain.lstrip(".").lower()
            if name == domain or name.endswith("." + domain):
                self._client.cookies.jar.clear(cookie.domain, cookie.path, cookie.name)

    # --- requests --------------------------------------------------------------------

    def get(
        self,
        url: str,
        *,
        min_delay_ms: int = DEFAULT_MIN_DELAY_MS,
        robots_policy: RobotsPolicyName = "respect",
        permission_ref: str | None = None,
        headers: Mapping[str, str] | None = None,
        budget: CinemaBudget | None = None,
    ) -> httpx.Response:
        """GET ``url`` under every §10.2 rule. Returns the final response (any status
        other than the retried ones); raises the typed errors of ``core/errors.py``.

        ``budget`` is the cinema's 10-minute budget: checked before every attempt, so a
        cinema that runs out raises :class:`BudgetExceededError` instead of sending more.
        An open circuit for the host raises :class:`CircuitOpenError` with no I/O."""
        current = url
        origin = _host(url)
        for _ in range(MAX_REDIRECTS + 1):
            host = _host(current)
            if host != origin and headers is not None:
                # a session cookie (or any credential header) never follows to another host
                headers = {k: v for k, v in headers.items() if k.lower() not in _HOST_BOUND}
            self.breaker.before_request(host)
            if budget is not None:
                budget.check()
            delay_ms = self._check_robots(current, min_delay_ms, robots_policy, permission_ref)
            try:
                resp = self._get_with_retries(current, delay_ms, headers, budget)
            except (RetryableStatusError, RateLimitedError) as exc:
                self.breaker.record_failure(host, exc.status)
                raise
            except httpx.HTTPError:
                self.breaker.record_failure(host, None)
                raise
            self.breaker.record_status(host, resp.status_code)
            location = resp.headers.get("location")
            if resp.is_redirect and location:
                current = urljoin(current, location)
                continue
            return resp
        raise TooManyRedirectsError(f"more than {MAX_REDIRECTS} redirects", url_path=url_path(url))

    def post_form(
        self,
        url: str,
        form: Mapping[str, str],
        *,
        min_delay_ms: int = DEFAULT_MIN_DELAY_MS,
        robots_policy: RobotsPolicyName = "respect",
        permission_ref: str | None = None,
        headers: Mapping[str, str] | None = None,
        budget: CinemaBudget | None = None,
    ) -> httpx.Response:
        """POST a form to ``url`` under the same §10.2 rules as :meth:`get`: circuit breaker,
        time budget, robots (the URL's path must be allowed), per-host throttle, retries and
        user agent. For read-only endpoints that only answer POST (a schedule a site's own
        page loads with a form post). No redirects are followed (a redirect is returned as
        is) and no conditional-request cache is used."""
        host = _host(url)
        self.breaker.before_request(host)
        if budget is not None:
            budget.check()
        delay_ms = self._check_robots(url, min_delay_ms, robots_policy, permission_ref)
        try:
            resp = self._with_retries(url, delay_ms, headers, budget, form=dict(form))
        except (RetryableStatusError, RateLimitedError) as exc:
            self.breaker.record_failure(host, exc.status)
            raise
        except httpx.HTTPError:
            self.breaker.record_failure(host, None)
            raise
        self.breaker.record_status(host, resp.status_code)
        return resp

    def _get_with_retries(
        self,
        url: str,
        delay_ms: int,
        headers: Mapping[str, str] | None,
        budget: CinemaBudget | None,
    ) -> httpx.Response:
        return self._with_retries(url, delay_ms, headers, budget, form=None)

    def _with_retries(
        self,
        url: str,
        delay_ms: int,
        headers: Mapping[str, str] | None,
        budget: CinemaBudget | None,
        *,
        form: dict[str, str] | None,
    ) -> httpx.Response:
        for attempt in retrying(sleep=self._sleep, rng=self._rng):
            with attempt:
                if budget is not None:
                    budget.check()
                return self._send(
                    url, delay_ms, headers, attempt.retry_state.attempt_number, form=form
                )
        raise AssertionError("unreachable: tenacity reraises the last error")  # pragma: no cover

    def _send(
        self,
        url: str,
        delay_ms: int,
        headers: Mapping[str, str] | None,
        attempt: int,
        *,
        form: dict[str, str] | None = None,
    ) -> httpx.Response:
        path = url_path(url)
        request_headers = dict(headers or {})
        # Conditional requests only for GET: a POST answer depends on its form, and an
        # answer for a session (an explicit Cookie header) depends on that session.
        conditional = form is None and not any(k.lower() == "cookie" for k in request_headers)
        cached = self._validators.get(url) if conditional else None
        if cached is not None:
            etag, last_modified, _ = cached
            if etag:
                request_headers["If-None-Match"] = etag
            if last_modified:
                request_headers["If-Modified-Since"] = last_modified

        with self._throttle.slot(_host(url), delay_ms):
            start = self._clock()
            try:
                if form is None:
                    resp = self._client.get(url, headers=request_headers)
                else:
                    resp = self._client.post(url, data=form, headers=request_headers)
            except httpx.HTTPError as exc:
                self._log.warning(
                    "http.error",
                    url_path=path,
                    attempt=attempt,
                    error=type(exc).__name__,
                    durationMs=round((self._clock() - start) * 1000),
                )
                raise
            self._log.info(
                "http.request",
                url_path=path,
                method="GET" if form is None else "POST",
                transport=resp.extensions.get("moviespk_transport", "httpx"),
                status=resp.status_code,
                attempt=attempt,
                durationMs=round((self._clock() - start) * 1000),
            )

        if resp.status_code in RETRYABLE_STATUSES:
            raise RetryableStatusError(
                f"{resp.status_code} on {path}", url_path=path, status=resp.status_code
            )
        if resp.status_code == 429:
            raise RateLimitedError(
                url_path=path, retry_after_s=parse_retry_after(resp.headers.get("retry-after"))
            )
        if resp.status_code == 304 and cached is not None:
            return cached[2]
        if resp.status_code == 200 and conditional:
            etag, last_modified = resp.headers.get("etag"), resp.headers.get("last-modified")
            if etag or last_modified:
                resp.read()
                self._validators[url] = (etag, last_modified, resp)
        return resp
