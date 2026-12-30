// On demand only. No Google credentials, no sitemap submissions, no recursive crawl.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { resolve } from "node:path";

const site = "https://cinema.wadi.pk";
const sixHours = 6 * 3600000;

export function inventory(xml, previous = []) {
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (
    !xml.includes("</urlset>") ||
    !locations.includes(site + "/") ||
    new Set(locations).size !== locations.length
  )
    throw Error("Invalid sitemap");
  for (const location of locations) {
    const url = new URL(location);
    if (
      url.origin !== site ||
      url.href !== location ||
      url.search ||
      url.hash ||
      !/^\/[a-z0-9/-]*$/.test(url.pathname)
    )
      throw Error("Unexpected sitemap address");
    if (url.pathname !== "/ur" && !url.pathname.startsWith("/ur/")) {
      const twin = site + "/ur" + (url.pathname === "/" ? "" : url.pathname);
      if (!locations.includes(twin)) throw Error("Missing Urdu partner");
    } else if (!locations.includes(site + (url.pathname.slice(3) || "/"))) {
      throw Error("Missing English partner");
    }
  }
  if (previous.length && locations.length < previous.length * 0.75)
    throw Error("Inventory dropped by over 25%. Review before replacing baseline");
  return locations;
}

function matchesUrl(value, expected) {
  return !!value && URL.canParse(value) && new URL(value).href === expected;
}

export function inspect(html, url, now = Date.now()) {
  const errors = [];
  const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
  if (!matchesUrl(canonical, url)) errors.push("canonical");
  if (/<meta[^>]*name="(?:robots|googlebot)"[^>]*noindex/i.test(html)) errors.push("noindex");
  if (!/<h1[\s>]/i.test(html)) errors.push("heading");
  for (const match of html.matchAll(
    /<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs,
  )) {
    for (const obj of [JSON.parse(match[1])].flat()) {
      if (obj["@type"] === "ScreeningEvent" && !(Date.parse(obj.startDate) > now))
        errors.push("expired event");
    }
  }
  const data = html.replaceAll('\\"', '"');
  if ([...data.matchAll(/"startsAt":"([^"]+)"/g)].some((m) => Date.parse(m[1]) <= now))
    errors.push("past start in payload, inspect visibility");
  if (
    url.includes("/cinemas/") &&
    [...data.matchAll(/"lastScrapedAt":"([^"]+)"/g)].some((m) => now - Date.parse(m[1]) > sixHours)
  )
    errors.push("stale venue");
  return [...new Set(errors)];
}

export function languageErrors(html, url) {
  const path = new URL(url).pathname.replace(/^\/ur(?=\/|$)/, "") || "/";
  const en = site + path,
    ur = site + "/ur" + (path === "/" ? "" : path);
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  return Object.entries({ "en-PK": en, "ur-PK": ur, "x-default": en })
    .filter(
      ([lang, href]) =>
        !tags.some(
          (tag) =>
            tag.toLowerCase().includes('hreflang="' + lang.toLowerCase() + '"') &&
            matchesUrl(tag.match(/\shref="([^"]+)"/i)?.[1], href),
        ),
    )
    .map(([lang]) => "alternate " + lang);
}

// One public status document covers all venues. Never contact an operator or
// store run summaries. Read the current state cell, ignoring older run badges.
export function venueAlerts(html, locations) {
  const status = new Map();
  for (const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const path = row.match(/href="(\/cinemas\/[a-z0-9-]+)"/)?.[1];
    const current = row.match(/<td\b[^>]*>([\s\S]*?)<\/td>/i)?.[1];
    if (path && current) status.set(site + path, current.replace(/<[^>]*>/g, "").trim());
  }
  const alerts = {};
  if (!status.size) return { [site + "/status"]: ["venue status unavailable"] };
  for (const url of locations.filter((u) => u.startsWith(site + "/cinemas/"))) {
    if (!status.has(url)) alerts[url] = ["missing venue status"];
  }
  for (const [url, state] of status) {
    if (state === "Check succeeded" || state === "No shows listed") continue;
    alerts[url] = [state === "Schedule may be outdated" ? "stale venue" : "review venue status"];
  }
  if ([...status.values()].every((state) => state === "No shows listed"))
    alerts[site + "/status"] = ["all venues empty"];
  return alerts;
}

async function main(file) {
  if (!file) throw Error("Pass an explicit, private state file path");
  let previous = {};
  try {
    previous = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const read = async (url) => {
    await wait(2500);
    const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    if (response.status !== 200 ||
        (url !== site + "/status" && /noindex/i.test(response.headers.get("x-robots-tag") ?? "")))
      throw Error("Check response for " + url + " HTTP " + response.status);
    return response.text();
  };
  const locations = inventory(await read(site + "/sitemap.xml"), previous.locations);
  const index = previous.index ?? 0;
  const sample = (path) => {
    const matches = locations.filter((u) => u.startsWith(site + path));
    return matches[index % matches.length];
  };
  const film = sample("/movies/"),
    cinema = sample("/cinemas/");
  const city = ["/lahore", "/karachi", "/islamabad"][index % 3];
  const targets = new Set([
    site + "/",
    site + city,
    site + "/ur" + city,
    site + "/movies",
    film,
    cinema,
    film?.replace(site, site + "/ur"),
    cinema?.replace(site, site + "/ur"),
  ]);
  const failures = venueAlerts(await read(site + "/status"), locations);
  for (const url of targets) {
    if (!url) continue;
    const html = await read(url);
    const issues = [...inspect(html, url), ...languageErrors(html, url)];
    if (url === site + "/movies" && film && !html.includes('href="' + new URL(film).pathname + '"'))
      issues.push("sample film lacks clean hub link");
    if (issues.length) failures[url] = [...new Set([...(failures[url] ?? []), ...issues])];
  }
  const repeated = Object.keys(failures).filter((url) => previous.failures?.[url]);
  writeFileSync(file, JSON.stringify({ locations, failures, index: index + 1 }), { mode: 0o600 });
  console.log(JSON.stringify({ pages: locations.length, failures, repeated }));
  if (Object.keys(failures).length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  main(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
