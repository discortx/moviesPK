"""Opt-in Excalibur direct HTTP transport for public cinema listings."""

import json
import os
import re
import shutil
import subprocess
import threading
from concurrent.futures import Future
from contextlib import suppress
from pathlib import Path
from typing import Any

import httpx

_BRIDGE = Path(__file__).with_suffix(".mjs")
_GET = re.compile(
    r"https://(?:web\.cinepax\.com/api/(?:(?:movies|advance-booking)\?cinemaId=[0-9]+|upcoming)"
    r"|(?:cinestar\.pk|universalcinemas\.com|cuecinemas\.com)/browsing/Cinemas/Details/[0-9]+"
    r"|(?:universalcinemas\.com|cuecinemas\.com)/Browsing/Movies/ComingSoon"
    r"|www\.chalocinemas\.com/showtimes\?branch=[0-9]+&date=\d{4}-\d{2}-\d{2}"
    r"|nueplex\.com/)"
)
_POST = {
    "https://thearena.com.pk/api/get_schedules",
    "https://cinegoldplex.com/api/get_schedules",
    "https://nueplex.com/branch",
    "https://nueplex.com/showtime.html",
}
_POST.update(
    f"https://{host}/Browsing/QuickTickets/{action}"
    for host in ("cinestar.pk", "universalcinemas.com", "cuecinemas.com")
    for action in ("Movies", "Sessions")
)
_BRANCH_PAGES = {"https://nueplex.com/", "https://nueplex.com/showtime.html"}
_RESPONSE_HEADERS = {"etag", "last-modified", "retry-after", "location", "content-type"}
_NODE_ENV = {"PATH", "SYSTEMROOT", "TEMP", "TMP", "TMPDIR", "HOME", "USERPROFILE"}


_REPLY_TIMEOUT = 35.0


class _Worker:
    """Multiplex the scraper's cinema threads over one Node process per client."""

    def __init__(self, node: str, root: Path) -> None:
        self.node = node
        self.root = root
        self._lock = threading.Lock()
        self._process: subprocess.Popen[bytes] | None = None
        self._reader: threading.Thread | None = None
        self._pending: dict[int, Future[dict[str, Any]]] = {}
        self._sequence = 0
        self._closed = False

    def _start(self) -> subprocess.Popen[bytes]:
        process = subprocess.Popen(  # noqa: S603
            [self.node, "--import", "tsx", str(_BRIDGE)],
            cwd=self.root,
            env={k: v for k, v in os.environ.items() if k.upper() in _NODE_ENV},
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
        self._process = process
        self._reader = threading.Thread(target=self._read, args=(process,), daemon=True)
        self._reader.start()
        return process

    def _read(self, process: subprocess.Popen[bytes]) -> None:
        assert process.stdout is not None
        try:
            with process.stdout:
                for line in process.stdout:
                    message = json.loads(line)
                    if not isinstance(message, dict) or type(message.get("id")) is not int:
                        break
                    with self._lock:
                        if self._process is not process:
                            return
                        future = self._pending.pop(message["id"], None)
                    if future is None:
                        break
                    result = message.get("result")
                    if isinstance(result, dict):
                        future.set_result(result)
                    else:
                        future.set_exception(OSError("Excalibur fetch failed"))
        except (OSError, ValueError):
            pass
        finally:
            with self._lock:
                self._stop(process)

    def _stop(self, process: subprocess.Popen[bytes]) -> None:
        # Called under the lock. A late EOF must never tear down a replacement.
        if self._process is not process:
            return
        self._process = None
        for future in self._pending.values():
            future.set_exception(OSError("Excalibur worker stopped"))
        self._pending.clear()
        assert process.stdin is not None
        with suppress(BrokenPipeError):
            process.stdin.close()
        if self._closed:
            # EOF lets an idle Node process drain its streams and close its pool.
            try:
                process.wait(timeout=1)
                return
            except subprocess.TimeoutExpired:
                pass
        process.kill()
        process.wait()

    def exchange(self, payload: dict[str, object]) -> dict[str, Any]:
        with self._lock:
            if self._closed:
                raise OSError("Excalibur worker is closed")
            process = self._process or self._start()
            self._sequence += 1
            future: Future[dict[str, Any]] = Future()
            self._pending[self._sequence] = future
            frame = json.dumps({"id": self._sequence, "input": payload}) + "\n"
            assert process.stdin is not None
            try:
                process.stdin.write(frame.encode())
                process.stdin.flush()
            except OSError:
                self._stop(process)
                raise
        # Never hold the write lock while waiting for a cinema to respond.
        try:
            return future.result(timeout=_REPLY_TIMEOUT)
        except TimeoutError:
            with self._lock:
                self._stop(process)
            raise

    def close(self) -> None:
        with self._lock:
            self._closed = True
            if self._process is not None:
                self._stop(self._process)
        if self._reader is not None:
            self._reader.join()


class ExcaliburTransport(httpx.BaseTransport):
    def __init__(self, root: Path, fallback: httpx.BaseTransport | None = None) -> None:
        self.root = root.resolve()
        node = shutil.which("node")
        if not node:
            raise ValueError("Excalibur requires Node.js")
        self._worker = _Worker(node, self.root)
        if (
            (self.root / "VERSION").read_text().strip() != "1.2.2"
            or not (self.root / "packages/gateway/src/tiers/direct.ts").is_file()
            or not (self.root / "node_modules/tsx/package.json").is_file()
        ):
            raise ValueError("Expected Excalibur v1.2.2 with npm ci completed")
        self.fallback = fallback or httpx.HTTPTransport()

    def close(self) -> None:
        self._worker.close()
        self.fallback.close()

    def handle_request(self, request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        form = (
            request.method == "POST"
            and url in _POST
            and request.headers.get("content-type") == "application/x-www-form-urlencoded"
        )
        if (
            not (form or (request.method == "GET" and _GET.fullmatch(url)))
            or "authorization" in request.headers
        ):
            return self.fallback.handle_request(request)

        headers = {
            k: v for k, v in request.headers.items() if k in {"if-none-match", "if-modified-since"}
        }
        # Ignore incidental cookies from robots.txt on stateless listing feeds.
        if url in _BRANCH_PAGES and "cookie" in request.headers:
            headers["cookie"] = request.headers["cookie"]
        payload: dict[str, object] = {
            "url": url,
            "userAgent": request.headers["user-agent"],
            "headers": headers,
        }
        if form:
            headers["content-type"] = request.headers["content-type"]
            payload["body"] = request.read().decode("ascii")
        try:
            result = self._worker.exchange(payload)
        except TimeoutError as exc:
            raise httpx.ReadTimeout("Excalibur timed out", request=request) from exc
        except OSError as exc:
            raise httpx.NetworkError("Excalibur request failed", request=request) from exc

        # The engine has already decompressed and decoded the text.
        try:
            response_headers = [
                (k, v) for k, v in result["headers"].items() if k in _RESPONSE_HEADERS
            ]
            if url == "https://nueplex.com/branch":
                response_headers.extend(("set-cookie", v) for v in result.get("cookies", []))
            return httpx.Response(
                result["status"],
                headers=response_headers,
                content=result["html"].encode("utf-8"),
                extensions={"moviespk_transport": "excalibur"},
            )
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise httpx.DecodingError("Invalid Excalibur reply", request=request) from exc
