"""Opt-in Excalibur direct HTTP transport for public cinema listings."""

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import httpx

_BRIDGE = Path(__file__).with_suffix(".mjs")
_GET = re.compile(
    r"https://(?:web\.cinepax\.com/api/(?:movies|advance-booking)\?cinemaId=[0-9]+"
    r"|(?:cinestar\.pk|universalcinemas\.com|cuecinemas\.com)/browsing/Cinemas/Details/[0-9]+"
    r"|www\.chalocinemas\.com/showtimes\?branch=[0-9]+&date=\d{4}-\d{2}-\d{2}"
    r"|nueplex\.com/)"
)
_POST = {
    "https://thearena.com.pk/api/get_schedules",
    "https://cinegoldplex.com/api/get_schedules",
    "https://nueplex.com/branch",
    "https://nueplex.com/showtime.html",
}
_BRANCH_PAGES = {"https://nueplex.com/", "https://nueplex.com/showtime.html"}
_RESPONSE_HEADERS = {"etag", "last-modified", "retry-after", "location", "content-type"}
_NODE_ENV = {"PATH", "SYSTEMROOT", "TEMP", "TMP", "TMPDIR", "HOME", "USERPROFILE"}


class ExcaliburTransport(httpx.BaseTransport):
    def __init__(self, root: Path, fallback: httpx.BaseTransport | None = None) -> None:
        self.root = root.resolve()
        node = shutil.which("node")
        if not node:
            raise ValueError("Excalibur requires Node.js")
        self.node = node
        if (
            (self.root / "VERSION").read_text().strip() != "1.2.2"
            or not (self.root / "packages/gateway/src/tiers/direct.ts").is_file()
            or not (self.root / "node_modules/tsx/package.json").is_file()
        ):
            raise ValueError("Expected Excalibur v1.2.2 with npm ci completed")
        self.fallback = fallback or httpx.HTTPTransport()

    def close(self) -> None:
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
            proc = subprocess.run(  # noqa: S603
                [self.node, "--import", "tsx", str(_BRIDGE)],
                cwd=self.root,
                env={k: v for k, v in os.environ.items() if k.upper() in _NODE_ENV},
                input=json.dumps(payload).encode(),
                capture_output=True,
                timeout=35,
                check=True,
            )
        except subprocess.TimeoutExpired as exc:
            raise httpx.ReadTimeout("Excalibur timed out", request=request) from exc
        except (OSError, subprocess.CalledProcessError) as exc:
            raise httpx.NetworkError("Excalibur request failed", request=request) from exc

        # The engine has already decompressed and decoded the text.
        try:
            result = json.loads(proc.stdout)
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
