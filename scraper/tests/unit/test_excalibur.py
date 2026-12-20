import json
import subprocess
from pathlib import Path
from unittest.mock import Mock

import httpx
import pytest

from moviespk_scraper.cli import main
from moviespk_scraper.core.errors import RobotsDisallowedError
from moviespk_scraper.core.excalibur import ExcaliburTransport
from moviespk_scraper.core.http import ScraperHttpClient

URL = "https://web.cinepax.com/api/movies?cinemaId=0000000012"


@pytest.fixture
def engine(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Mock:
    (tmp_path / "VERSION").write_text("1.2.2")
    for path in ("packages/gateway/src/tiers/direct.ts", "node_modules/tsx/package.json"):
        (tmp_path / path).parent.mkdir(parents=True)
        (tmp_path / path).touch()
    monkeypatch.setattr("shutil.which", lambda _: "node")
    run = Mock()
    monkeypatch.setattr(subprocess, "run", run)
    return run


def reply(status: int, **headers: str) -> Mock:
    return Mock(stdout=json.dumps({"status": status, "headers": headers, "html": "[]"}))


def test_feed_and_validators(tmp_path, engine, monkeypatch):
    monkeypatch.setenv("MONGODB_URI_SCRAPER", "private")
    engine.side_effect = [reply(200, etag="abc"), reply(304)]
    fallback = httpx.MockTransport(lambda _: httpx.Response(404))
    transport = ExcaliburTransport(tmp_path, fallback)
    with ScraperHttpClient("MoviesPKBot", transport=transport, sleep=lambda _: None) as http:
        assert http.get(URL).json() == []
        assert http.get(URL).status_code == 200
    args = engine.call_args.kwargs
    assert json.loads(args["input"]) == {
        "url": URL,
        "userAgent": "MoviesPKBot",
        "headers": {"if-none-match": "abc"},
    }
    assert "MONGODB_URI_SCRAPER" not in args["env"]


def test_redirect_rechecks_robots(tmp_path, engine):
    engine.return_value = reply(302, location="https://other.example/film")

    def robots(request):
        assert request.url.path == "/robots.txt"
        if request.url.host == "other.example":
            return httpx.Response(200, text="User-agent: *\nDisallow: /")
        return httpx.Response(404)

    transport = ExcaliburTransport(tmp_path, httpx.MockTransport(robots))
    with (
        ScraperHttpClient("MoviesPKBot", transport=transport, sleep=lambda _: None) as http,
        pytest.raises(RobotsDisallowedError),
    ):
        http.get(URL)
    engine.assert_called_once()


def test_only_public_feeds(tmp_path, engine):
    transport = ExcaliburTransport(tmp_path, httpx.MockTransport(lambda _: httpx.Response(204)))
    with httpx.Client(transport=transport) as client:
        assert client.post(URL).status_code == 204
        assert client.get(URL, headers={"Authorization": "test"}).status_code == 204
        assert client.get(URL + "&other=1").status_code == 204
        assert client.get("https://other.example/").status_code == 204
        engine.assert_not_called()
        engine.return_value = reply(200)
        response = client.get(URL, headers={"Cookie": "branch=x"})
        assert response.extensions["moviespk_transport"] == "excalibur"
        assert "cookie" not in json.loads(engine.call_args.kwargs["input"])["headers"]
        engine.return_value = reply(429, **{"retry-after": "20"})
        response = client.get(URL.replace("movies", "advance-booking"))
        assert response.status_code == 429
        assert response.headers["retry-after"] == "20"


def test_engine_failure_does_not_resend_directly(tmp_path, engine):
    engine.side_effect = subprocess.TimeoutExpired("node", 35)
    fallback = Mock()
    transport = ExcaliburTransport(tmp_path, httpx.MockTransport(fallback))
    with httpx.Client(transport=transport) as client, pytest.raises(httpx.ReadTimeout):
        client.get(URL)
    fallback.assert_not_called()


@pytest.mark.parametrize(
    "url",
    [
        "https://cuecinemas.com/browsing/Cinemas/Details/1001",
        "https://cinestar.pk/browsing/Cinemas/Details/0005",
        "https://universalcinemas.com/browsing/Cinemas/Details/8888",
        "https://www.chalocinemas.com/showtimes?branch=1&date=2026-12-20",
    ],
)
def test_html_listings(tmp_path, engine, url):
    engine.return_value = reply(200)
    transport = ExcaliburTransport(tmp_path, httpx.MockTransport(Mock()))
    with httpx.Client(transport=transport) as client:
        assert client.get(url).status_code == 200
    assert json.loads(engine.call_args.kwargs["input"])["url"] == url


@pytest.mark.parametrize("host", ["thearena.com.pk", "cinegoldplex.com"])
def test_schedules_forms(tmp_path, engine, host):
    engine.return_value = reply(200)
    transport = ExcaliburTransport(tmp_path, httpx.MockTransport(Mock()))
    with httpx.Client(transport=transport) as client:
        client.post(f"https://{host}/api/get_schedules", data={"branchId": "1", "loungeId": "2"})
    payload = json.loads(engine.call_args.kwargs["input"])
    assert payload["body"] == "branchId=1&loungeId=2"
    assert payload["headers"]["content-type"] == "application/x-www-form-urlencoded"


def test_nueplex_keeps_branch_selection_isolated(tmp_path, engine):
    base = "https://nueplex.com"
    selected = {"status": 200, "headers": {}, "html": "", "cookies": ["PHPSESSID=a; Path=/"]}
    engine.side_effect = [Mock(stdout=json.dumps(selected)), reply(200), reply(200), reply(200)]
    transport = ExcaliburTransport(tmp_path, httpx.MockTransport(lambda _: httpx.Response(404)))
    with ScraperHttpClient("MoviesPKBot", transport=transport, sleep=lambda _: None) as http:
        http.isolate_cookies(base)
        branch = http.post_form(base + "/branch", {"branch": "1"})
        assert branch.headers.get_list("set-cookie") == selected["cookies"]
        headers = {"Cookie": "PHPSESSID=a"}
        http.get(base + "/", headers=headers)
        http.post_form(base + "/showtime.html", {"showCinema": "All"}, headers=headers)
        http.post_form(base + "/branch", {"branch": "2"})
    calls = [json.loads(c.kwargs["input"]) for c in engine.call_args_list]
    assert [c["headers"].get("cookie") for c in calls] == [None, "PHPSESSID=a", "PHPSESSID=a", None]


@pytest.mark.parametrize(("setting", "enabled"), [(None, False), ("false", False), ("true", True)])
def test_runtime_seat_switch(monkeypatch, setting, enabled):
    monkeypatch.delenv("MOVIESPK_SEATS_ENABLED", raising=False)
    if setting is not None:
        monkeypatch.setenv("MOVIESPK_SEATS_ENABLED", setting)
    canary = Mock(return_value=0)
    monkeypatch.setattr("moviespk_scraper.cli._canary", canary)
    fixtures = Path(__file__).parents[1] / "fixtures/cinepax-amanah-mall/2026-12-05"
    assert main(["run", "--job", "canary", "--dry-run", "--offline", str(fixtures)]) == 0
    cinemas = canary.call_args.args[1]
    assert any(c.seats_allowed for c in cinemas) is enabled
    assert all(not c.seats_allowed for c in cinemas if c.adapter != "cinepax")


def test_invalid_checkout_and_offline_precedence(tmp_path, monkeypatch):
    monkeypatch.setenv("MOVIESPK_EXCALIBUR_DIR", str(tmp_path))
    monkeypatch.setenv("SCRAPER_USER_AGENT", "MoviesPKBot")
    args = ["run", "--job", "full", "--dry-run", "--cinema", "cinepax-amanah-mall"]
    assert main(args) == 2
    fixtures = Path(__file__).parents[1] / "fixtures/cinepax-amanah-mall/2026-12-05"
    assert main([*args, "--offline", str(fixtures)]) == 0


def test_vendored_runtime_matches_transport(tmp_path, monkeypatch):
    """A release update must keep the checked-in engine and transport in sync."""
    vendor = Path(__file__).resolve().parents[3] / "vendor" / "excalibur"
    for name in (
        "VERSION",
        "packages/gateway/src/tiers/direct.ts",
        "packages/gateway/src/types.ts",
        "packages/gateway/src/ssrf.ts",
    ):
        target = tmp_path / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes((vendor / name).read_bytes())
    lock = json.loads((vendor / "package-lock.json").read_text())
    assert (
        lock["packages"]["node_modules/tsx"]["version"]
        == json.loads((vendor / "package.json").read_text())["dependencies"]["tsx"]
    )
    loader = tmp_path / "node_modules/tsx/package.json"
    loader.parent.mkdir(parents=True)
    loader.touch()
    monkeypatch.setattr("shutil.which", lambda _: "node")
    with ExcaliburTransport(tmp_path, httpx.MockTransport(Mock())) as transport:
        assert transport.root == tmp_path.resolve()
