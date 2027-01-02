import en from "../src/messages/en";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import NotFound, { generateMetadata as notFoundMetadata } from "../src/app/[locale]/not-found";
import { BackdropPicture } from "../src/components/BackdropPicture";
import { Poster } from "../src/components/Poster";
import { SiteFooter, TMDB_NOTICE } from "../src/components/SiteFooter";
import { FRESH, browserGet, serverGet, serverGetOrNull } from "../src/lib/api";
import {
  backdropSources,
  backdropUrl,
  imagesEnabled,
  phonePosterSrcSet,
  posterSources,
  posterUrl,
} from "../src/lib/images";
import { addDays, asOfLabel, formatPktDay, formatPktTime, pktDate } from "../src/lib/time";

/** P3-04: images, time, API client, footer, 404 (plan §9.3, §11.3.4). */

const BASE = "https://img.example.test/img";
const KEY = "movies/6b0ad79304040967adf0d459/poster-c5a0d7b2";
const POSTER = { key: KEY, width: 780, height: 1170 };

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function images(enabled: string | undefined, base: string | undefined = BASE) {
  vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", base ?? "");
  vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", enabled ?? "");
}

describe("lib/images", () => {
  it("builds <base>/<key>-w<w>.webp", () => {
    images("true", `${BASE}/`);
    expect(posterUrl(KEY, 342)).toBe(`${BASE}/${KEY}-w342.webp`);
  });

  it("srcset per use: list 185+342, small 185, hero 342+780 (w780 only on the hero)", () => {
    images("true");
    expect(posterSources(KEY, "list")).toEqual({
      src: `${BASE}/${KEY}-w342.webp`,
      srcSet: `${BASE}/${KEY}-w185.webp 185w, ${BASE}/${KEY}-w342.webp 342w`,
    });
    expect(posterSources(KEY, "small")?.srcSet).toBe(`${BASE}/${KEY}-w185.webp 185w`);
    expect(posterSources(KEY, "hero")?.srcSet).toContain("-w780.webp 780w");
    expect(posterSources(KEY, "list")?.srcSet).not.toContain("780");
    for (const set of ["list", "small", "feature", "hero"] as const)
      expect(posterSources(KEY, set)?.srcSet).not.toContain("w640"); // a source of its own
  });

  it("a phone's hero poster: the w640 copy alone when it exists, else w342 and w780", () => {
    images("true");
    const poster = { key: KEY, width: 780, height: 1170 };
    expect(phonePosterSrcSet({ ...poster, phone: true })).toBe(`${BASE}/${KEY}-w640.webp 640w`);
    expect(phonePosterSrcSet(poster)).toBe(posterSources(KEY, "hero")?.srcSet);
    images("false");
    expect(phonePosterSrcSet({ ...poster, phone: true })).toBeNull();
    expect(phonePosterSrcSet(poster)).toBeNull();
  });

  it("kill switch, missing base or a bad key: no URL at all", () => {
    images("false");
    expect(imagesEnabled()).toBe(false);
    expect(posterUrl(KEY, 342)).toBeNull();
    images("true", "");
    expect(posterUrl(KEY, 342)).toBeNull();
    images("true");
    expect(posterUrl("../../secret", 342)).toBeNull();
    expect(posterUrl("movies/x/poster-1", 342)).toBeNull();
  });
});

describe("lib/images: backdrops", () => {
  const BACKDROP = "movies/6b0ad79304040967adf0d459/backdrop-0a1b2c3d";

  const two = `${BASE}/${BACKDROP}-w780.webp 780w, ${BASE}/${BACKDROP}-w1280.webp 1280w`;

  it("w780, w1280 and w1920 in the srcset, w1280 as src", () => {
    images("true");
    expect(backdropSources({ key: BACKDROP, width: 1920, height: 1080 })).toEqual({
      src: `${BASE}/${BACKDROP}-w1280.webp`,
      srcSet: `${two}, ${BASE}/${BACKDROP}-w1920.webp 1920w`,
    });
    // A smaller original: its w1920 file is described at its real width.
    expect(backdropSources({ key: BACKDROP, width: 1600, height: 900 })?.srcSet).toBe(
      `${two}, ${BASE}/${BACKDROP}-w1920.webp 1600w`,
    );
  });

  it("no w1920 for a backdrop stored before it existed, or no wider than w1280", () => {
    images("true");
    expect(backdropSources({ key: BACKDROP, width: 1280, height: 720 })?.srcSet).toBe(two);
    expect(backdropSources({ key: BACKDROP, width: 1000, height: 562 })?.srcSet).toBe(two);
  });

  it("the w640 phone copy only when the backdrop says it exists", () => {
    images("true");
    const phone = backdropSources({ key: BACKDROP, width: 1920, height: 1080, phone: true });
    expect(phone?.phone).toBe(`${BASE}/${BACKDROP}-w640.webp`);
    expect(phone?.srcSet).not.toContain("w640"); // never in the srcset: a source of its own
    expect(backdropSources({ key: BACKDROP, width: 1920, height: 1080 })).not.toHaveProperty(
      "phone",
    );
  });

  it("<BackdropPicture>: a <picture> with the phone source only when there is a phone copy", () => {
    images("true");
    const sources = backdropSources({ key: BACKDROP, width: 1920, height: 1080, phone: true })!;
    const { container, rerender } = render(
      <BackdropPicture sources={sources} className="hero-backdrop" loading="eager" />,
    );
    const source = container.querySelector("picture.backdrop-picture > source");
    expect(source?.getAttribute("media")).toBe("(max-width: 639px)");
    expect(source?.getAttribute("srcset")).toBe(`${BASE}/${BACKDROP}-w640.webp`);
    const img = container.querySelector("picture > img.hero-backdrop");
    expect(img?.getAttribute("srcset")).toBe(sources.srcSet);
    expect(img?.getAttribute("sizes")).toBe("100vw");
    expect(img?.getAttribute("alt")).toBe("");
    const old = { src: sources.src, srcSet: sources.srcSet };
    rerender(<BackdropPicture sources={old} className="hero-backdrop" loading="eager" />);
    expect(container.querySelector("picture")).toBeNull();
    expect(container.querySelector("img.hero-backdrop")?.getAttribute("src")).toBe(sources.src);
  });

  it("kill switch or a poster key: no URL at all", () => {
    images("false");
    expect(backdropSources({ key: BACKDROP, width: 1920, height: 1080 })).toBeNull();
    images("true");
    expect(backdropUrl(KEY, 780)).toBeNull(); // a poster key is not a backdrop
    expect(posterUrl(BACKDROP, 780)).toBeNull(); // and the other way round
  });
});

describe("<Poster>", () => {
  it("renders the srcset image, lazy unless priority", () => {
    images("true");
    render(<Poster poster={POSTER} title="Sanjog" />);
    const img = screen.getByRole("img", { name: "Poster: Sanjog" });
    expect(img.getAttribute("src")).toBe(`${BASE}/${KEY}-w342.webp`);
    expect(img.getAttribute("srcset")).toContain("185w");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("width")).toBe("780");
    expect(img.getAttribute("height")).toBe("1170");
  });

  it("a wider poster file still fills the same 2:3 frame as the others", () => {
    images("true");
    render(<Poster poster={{ ...POSTER, height: 1092 }} title="Inherit" />);
    const img = screen.getByRole("img", { name: "Poster: Inherit" });
    // The frame, not the file, sets the shape: cards in a row keep one height.
    expect(img.className).toContain("aspect-[2/3]");
    expect(img.className).toContain("object-cover");
    expect(img.getAttribute("height")).toBe("1092");
  });

  it("the hero is eager with fetchpriority high", () => {
    images("true");
    render(<Poster poster={POSTER} title="Sanjog" set="hero" priority />);
    const img = screen.getByRole("img", { name: "Poster: Sanjog" });
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")).toBe("high");
  });

  it.each([
    ["no poster", "true", null],
    ["kill switch off", "false", POSTER],
  ])("%s → the placeholder, no remote URL", (_name, enabled, poster) => {
    images(enabled);
    const { container } = render(<Poster poster={poster} title="Belkis" />);
    // Drawn in the page: no <img>, so no request of any kind and never an LCP image.
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "Belkis (no poster)" }).textContent).toBe("No poster");
    expect(container.innerHTML).not.toContain("img.example.test");
  });

  it("a failed load falls back to the placeholder", () => {
    images("true");
    render(<Poster poster={POSTER} title="Sanjog" />);
    fireEvent.error(screen.getByRole("img", { name: "Poster: Sanjog" }));
    const placeholder = screen.getByRole("img", { name: "Sanjog (no poster)" });
    expect(placeholder.tagName).toBe("DIV");
    expect(placeholder.hasAttribute("data-placeholder")).toBe(true);
  });
});

describe("lib/time (PKT)", () => {
  it("formats instants in PKT whatever the device zone", () => {
    expect(formatPktTime("2026-11-30T14:30:00Z")).toBe("7:30 PM");
    expect(formatPktTime("2026-11-30T19:15:00Z")).toBe("12:15 AM"); // next PKT day
    expect(asOfLabel("2026-11-30T03:05:00Z", en)).toBe("as of 8:05 AM PKT");
  });

  it("PKT dates and day labels", () => {
    expect(pktDate(new Date("2026-11-30T18:59:59Z"))).toBe("2026-11-30");
    expect(pktDate(new Date("2026-11-30T19:00:00Z"))).toBe("2026-12-01");
    expect(addDays("2026-11-30", 2)).toBe("2026-12-02");
    expect(formatPktDay("2026-11-30", en)).toMatch(/Mon.*30.*Nov/);
  });
});

describe("lib/api", () => {
  it("server calls use API_ORIGIN with revalidate; browser calls are same-origin", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test/");
    const fetchMock = vi.fn(() => Promise.resolve(Response.json({ data: [], meta: {} })));
    vi.stubGlobal("fetch", fetchMock);
    await serverGet("cinemas?city=lahore", 3600);
    await browserGet("/movies?city=lahore");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.example.test/api/v1/cinemas?city=lahore",
      { next: { revalidate: 3600 } },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/v1/movies?city=lahore", {});
  });

  it("FRESH: Next keeps no copy, and an API that hangs is given up on (QA-04)", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const stop = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(stop.signal);
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_, reject) =>
          init.signal!.addEventListener("abort", () => reject(new Error("timed out"))),
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const answer = serverGetOrNull("status", FRESH);
    expect(fetchMock.mock.calls[0]![1]).toMatchObject({ next: { revalidate: 0 } });
    expect(timeout).toHaveBeenCalledWith(8000);
    stop.abort();
    expect(await answer).toBeNull();
    timeout.mockRestore();
  });

  it("errors: browserGet throws, serverGetOrNull returns null", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 503 }))),
    );
    await expect(browserGet("status")).rejects.toThrow("API 503");
    expect(await serverGetOrNull("status", 300)).toBeNull();
    vi.stubEnv("API_ORIGIN", "");
    await expect(serverGet("status", 300)).rejects.toThrow("API_ORIGIN");
  });
});

describe("footer and 404", () => {
  it("footer: TMDB notice, the city links and the about/privacy/terms/status/contact links", () => {
    render(<SiteFooter />);
    expect(screen.getByText(TMDB_NOTICE)).toBeTruthy();
    expect(screen.getByRole("link", { name: "The Movie Database (TMDB)" })).toBeTruthy();
    // The official logo is inline SVG: no image request on any page (error pages included).
    expect(screen.getByRole("img", { name: "TMDB" }).tagName.toLowerCase()).toBe("svg");
    for (const [name, href] of [
      ["About", "/about"],
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Status", "/status"],
      ["Contact", "mailto:kalime5891@gmail.com"],
      ["Lahore", "/lahore"],
    ])
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
    // Tomorrow's date is worked out in the browser: the pages are cached.
    expect(screen.getByRole("link", { name: "Tomorrow's Movies" }).getAttribute("href")).toBe(
      `/movies?date=${addDays(pktDate(), 1)}`,
    );
    expect(document.querySelector("footer details")).toBeNull();
    expect(screen.queryByText(/Always confirm/)).toBeNull();
  });

  it("404 page: link home, noindex, no images", async () => {
    const { container } = render(<NotFound />);
    expect(screen.getByRole("link", { name: "Go to the home page" }).getAttribute("href")).toBe(
      "/",
    );
    expect((await notFoundMetadata({})).robots).toEqual({ index: false, follow: false });
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("the Worker host is in no source file (plan §11.3.4)", () => {
  it("only environment configuration names it", () => {
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else files.push(path);
      }
    };
    walk(join(__dirname, "..", "src"));
    walk(join(__dirname, "..", "public"));
    // A Worker host (<worker>.<account>.workers.dev), not the word: /privacy names workers.dev.
    const host = /[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev/i;
    const hits = files.filter((f) => host.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});
