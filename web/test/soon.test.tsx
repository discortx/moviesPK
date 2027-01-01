import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComingSoonMovie } from "../src/lib/types";

/** Coming soon (design.md M34): the page, the card, the home row's choice and the movie page. */

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/coming-soon",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const page = await import("../src/app/[locale]/coming-soon/page");
const moviePage = await import("../src/app/[locale]/movies/[slug]/page");
const { AnnouncedDates } = await import("../src/components/AnnouncedDates");
const { LocaleProvider } = await import("../src/features/locale/LocaleProvider");
const { chainName, homeSoon, releaseDay, soonGroups, stillAhead } =
  await import("../src/features/soon/soon");
const { default: en } = await import("../src/messages/en");
const { default: ur } = await import("../src/messages/ur");

const NOW = new Date("2027-01-01T12:00:00+05:00");
const TODAY = "2027-01-01";
let n = 0;

function soon(title: string, date: string, extra: Partial<ComingSoonMovie> = {}): ComingSoonMovie {
  n += 1;
  return {
    id: n.toString(16).padStart(24, "0"),
    slug: title.toLowerCase().replace(/\W+/g, "-"),
    title,
    genres: ["drama"],
    languages: ["en"],
    rating: {},
    poster: { key: `movies/${"a".repeat(24)}/poster-aaaaaaaa`, width: 780, height: 1170 },
    matchStatus: "matched",
    nowShowing: false,
    releaseDate: TODAY,
    date,
    announced: [{ chain: "cue", date }],
    ...extra,
  };
}

const LIST = [
  soon("Saraab", "2027-01-08", { languages: ["ur", "other"] }),
  soon("Rinrada", "2027-01-08"),
  soon("Bunker", "2027-01-15"),
  soon("Last Card", "2027-02-11"),
  soon("First Later", "2027-02-12"),
  soon("Next Year", "2028-01-07"),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("API_ORIGIN", "https://api.example.test");
  vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
  vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function show(data: unknown, locale: "en" | "ur" = "en", status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ data, meta: {} }, { status })),
  );
  const ui = (await page.default({
    params: Promise.resolve({ locale }),
  } as never)) as ReactElement;
  return render(
    <LocaleProvider locale={locale} messages={locale === "ur" ? ur : en}>
      {ui}
    </LocaleProvider>,
  );
}

describe("/coming-soon", () => {
  it("has six weeks of posters by date, then Later with the date on each poster", async () => {
    await show(LIST);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Coming soon");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "8 January",
      "15 January",
      "11 February",
      "Later",
    ]);
    const first = screen.getByRole("region", { name: "8 January" });
    expect(first.textContent).toContain("Friday · 2 movies");
    expect(
      within(first)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/movies/saraab", "/movies/rinrada"]);
    const later = within(screen.getByRole("region", { name: "Later" }));
    expect(later.getAllByRole("img").map((i) => i.getAttribute("alt"))).toEqual([
      "Poster: First Later",
      "Poster: Next Year",
    ]);
    expect(later.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/movies/first-later",
      "/movies/next-year",
    ]);
    expect(later.getByText("12 February")).toBeTruthy();
    expect(later.getByText("7 January 2028")).toBeTruthy();
    expect(within(first).queryByText(/January/, { selector: "li *" })).toBeNull();
  });

  it("a movie without a poster has its name in the frame", async () => {
    await show([soon("Saraab", "2027-01-08", { poster: null })]);
    const frame = screen.getByRole("img", { name: "Saraab (no poster)" });
    expect(frame.textContent).toBe("Saraab");
    expect(frame.querySelector("svg")).not.toBeNull();
    expect(document.querySelector("main img")).toBeNull();
  });

  it("under Later the date has the corner to itself: no icon beneath it", async () => {
    await show([soon("Khan Tumhara", "2027-03-08", { poster: null })]);
    const frame = screen.getByRole("img", { name: "Khan Tumhara (no poster)" });
    expect(frame.textContent).toBe("Khan Tumhara");
    expect(frame.querySelector("svg")).toBeNull();
    expect(screen.getByText("8 March")).toBeTruthy();
  });

  it("a card has its genre and languages, no cinemas and no New flag", async () => {
    await show(LIST.slice(0, 1));
    const chips = [...document.querySelectorAll(".movie-card-chip")].map((c) => c.textContent);
    expect(chips).toEqual(["Drama", ", Urdu"]);
    expect(screen.queryByText("New")).toBeNull();
    expect(screen.queryByText(/cinema[s]?$/)).toBeNull();
  });

  it("says so when nothing is announced, and when the list cannot be loaded", async () => {
    await show([]);
    expect(screen.getByText(en.soon.empty)).toBeTruthy();
    cleanup();
    await show(null, "en", 503);
    expect(screen.getByText(en.unavailable)).toBeTruthy();
    expect(screen.queryByText(en.soon.empty)).toBeNull();
  });

  it("is in Urdu on /ur", async () => {
    await show(LIST, "ur");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(ur.soon.title);
    expect(screen.getByRole("heading", { name: "8 جنوری" })).toBeTruthy();
  });
});

describe("the dates", () => {
  it("leaves out passed ones on a page built before midnight", () => {
    const { groups, later } = soonGroups(LIST, "2027-01-09");
    expect(groups.map((g) => g.date)).toEqual(["2027-01-15", "2027-02-11", "2027-02-12"]);
    expect(later.map((m) => m.title)).toEqual(["Next Year"]);
    expect(stillAhead(LIST[0]!.announced, "2027-01-08")).toHaveLength(1);
    expect(stillAhead(LIST[0]!.announced, "2027-01-09")).toEqual([]);
    expect(stillAhead(undefined, TODAY)).toEqual([]);
    expect(releaseDay("2027-01-08", "2026-12-31", en)).toBe("8 January 2027");
  });

  it("the home row takes the next ten with a poster", () => {
    const many = Array.from({ length: 14 }, (_, i) =>
      soon(`Film ${i}`, "2027-01-08", i === 0 ? { poster: null } : {}),
    );
    const row = homeSoon([soon("Gone", "2026-12-31"), ...many], TODAY);
    expect(row).toHaveLength(10);
    expect(row[0]!.title).toBe("Film 1");
  });

  it("lists every chain with its own date", () => {
    render(
      <AnnouncedDates
        dates={[
          { chain: "cue", date: "2027-01-15" },
          { chain: "nueplex", date: "2027-01-22" },
        ]}
        today={TODAY}
        msg={en}
      />,
    );
    expect(screen.getByRole("heading", { name: "In cinemas from 15 January" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual([
      "CUE CinemasFri, 15 Jan",
      "Nueplex CinemasFri, 22 Jan",
    ]);
    expect(chainName("newchain")).toBe("Newchain");
  });
});

describe("an announced movie's page for search engines", () => {
  const meta = async (announced: { chain: string; date: string }[]) => {
    const movie = soon("Bunker", "2027-01-15", { poster: null, announced });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        Response.json({ data: url.includes("/days") ? [] : movie, meta: {} }),
      ),
    );
    return moviePage.generateMetadata({
      params: Promise.resolve({ locale: "en", slug: "bunker" }),
    } as never);
  };

  it("names the release date, and is listed although it has no poster or synopsis", async () => {
    const m = await meta([{ chain: "cue", date: "2027-01-15" }]);
    expect(m.title).toBe("Bunker Release Date in Pakistan");
    expect(m.robots).toBeUndefined();
  });

  it("is an ordinary movie page once the dates have passed", async () => {
    const m = await meta([{ chain: "cue", date: "2026-12-31" }]);
    expect(m.title).toBe("Bunker Showtimes in Pakistan");
    expect(m.robots).toEqual({ index: false, follow: true });
  });
});
