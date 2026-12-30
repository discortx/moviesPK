// Copy to an owner-only directory outside Git and install googleapis there.
import { createHmac, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const current = "https://cinema.wadi.pk/";
const former = "https://moviespk-web.vercel.app/";
const properties = [current, former, "sc-domain:cinema.wadi.pk", "sc-domain:wadi.pk"];
const scope = "https://www.googleapis.com/auth/webmasters.readonly";
const salt = randomBytes(32);
const label = (value) => createHmac("sha256", salt).update(value).digest("hex").slice(0, 20);

export function sanitize(key, value) {
  if (!value) return "";
  if (key === "query") {
    const brand = /cinema\s*ki\s*wadi|movies\s*pk|wadi\.pk/i.test(value);
    return (brand ? "brand-" : "other-") + label(value);
  }
  if (key !== "page") return String(value);
  let url;
  try {
    url = new URL(value);
  } catch {
    return "invalid-" + label(value);
  }
  if (![current, former].includes(url.origin + "/")) return "external-" + label(value);
  const flags = [];
  for (const [k, v] of url.searchParams) {
    if (
      /^(city|lang|genre|format|sort|date|near)$/.test(k) &&
      /^[a-zA-Z0-9,-]{1,36}$/.test(v) &&
      !/\d{7}/.test(v)
    )
      flags.push(k + "=" + v);
    else flags.push("private");
  }
  const path =
    /^\/[a-z0-9/-]*$/.test(url.pathname) && !/\d{7}/.test(url.pathname)
      ? url.pathname
      : "/redacted";
  return url.origin + path + (flags.length ? "?" + flags.join("&") : "") + "#" + label(value);
}

export async function request(fn, wait = sleep) {
  for (let i = 0; ; i++) {
    await wait(1100);
    try {
      return (await fn()).data;
    } catch (error) {
      const status = error.response?.status;
      if (i >= 3 || ![429, 500, 502, 503, 504].includes(status)) throw error;
      const headers = error.response?.headers;
      const delay = Number(headers?.get?.("retry-after") ?? headers?.["retry-after"]);
      if (delay > 120) throw error;
      await wait(Math.max(2000 * 2 ** i, (delay || 0) * 1000));
    }
  }
}

const day = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
export function compare(rows) {
  const last = rows
    .map((r) => r.date)
    .sort()
    .at(-1);
  if (!last) return [];
  return [7, 14, 28, 90].flatMap((days) =>
    [0, 1].map((offset) => {
      const end = day(last, -offset * days),
        start = day(end, 1 - days);
      const group = rows.filter((r) => r.date >= start && r.date <= end);
      const sum = (fn) => group.reduce((s, r) => s + fn(r), 0);
      const clicks = sum((r) => r.clicks),
        impressions = sum((r) => r.impressions);
      return {
        start,
        end,
        days,
        observed: group.length,
        clicks,
        impressions,
        ctr: impressions ? clicks / impressions : null,
        position: impressions ? sum((r) => r.position * r.impressions) / impressions : null,
      };
    }),
  );
}

export async function collect(g, [siteUrl, startDate, endDate, ...urls], save, wait = sleep) {
  const read = (fn) => request(fn, wait);
  const sites = (await read(() => g.sites.list())).siteEntry ?? [];
  const found = sites.filter(
    (s) =>
      properties.includes(s.siteUrl) &&
      ["siteOwner", "siteFullUser", "siteRestrictedUser"].includes(s.permissionLevel),
  );
  if (!siteUrl) return found.map((s) => s.siteUrl);
  const host = siteUrl === former ? former : current;
  if (
    !found.some((s) => s.siteUrl === siteUrl) ||
    ![startDate, endDate].every((x) => /^\d{4}-\d\d-\d\d$/.test(x) && day(x, 0) === x) ||
    startDate > endDate ||
    urls.length > 12 ||
    urls.some((s) => !s.startsWith(host) || !/^https:\/\/[a-z.-]+\/[a-z0-9/-]*$/.test(s))
  )
    throw new Error("Invalid property, dates or inspection URLs");
  const filters = siteUrl.startsWith("sc-domain:")
    ? [
        {
          filters: [
            {
              dimension: "page",
              operator: "includingRegex",
              expression: "^https://cinema\\.wadi\\.pk/",
            },
          ],
        },
      ]
    : [];
  const failures = [];
  async function optional(name, task) {
    try {
      await task();
    } catch (e) {
      const status = e.response?.status;
      if (
        !status ||
        [401, 429].includes(status) ||
        /quota|rateLimit/i.test(e.response?.data?.error?.errors?.[0]?.reason ?? "")
      )
        throw e;
      failures.push({ report: name, status });
    }
  }
  for (const type of ["web", "image", "news", "video", "discover", "googleNews"]) {
    const groups =
      type === "web"
        ? [
            "date",
            "date,page",
            "date,query",
            "query,page",
            "date,country",
            "date,device",
            "searchAppearance",
          ]
        : ["date"];
    for (const keys of groups) {
      const name = type + "-" + keys.replace(",", "-");
      const report = async () => {
        const dimensions = keys.split(","),
          rows = [];
        for (let startRow = 0; startRow < 100000; startRow += 25000) {
          const result = await read(() =>
            g.searchanalytics.query({
              siteUrl,
              requestBody: {
                type,
                dimensions,
                startDate,
                endDate,
                dataState: "final",
                rowLimit: 25000,
                startRow,
                dimensionFilterGroups: filters,
              },
            }),
          );
          const batch = result.rows ?? [];
          for (const { keys: values, clicks, impressions, position, ctr } of batch)
            rows.push({
              ...Object.fromEntries(dimensions.map((k, i) => [k, sanitize(k, values[i])])),
              clicks,
              impressions,
              position,
              ctr,
            });
          if (batch.length < 25000) break;
          if (startRow === 75000) failures.push({ report: name, status: "split-date-range" });
        }
        save(name, rows);
        if (name === "web-date") save("comparison", compare(rows));
      };
      if (name === "web-date") await report();
      else await optional(name, report);
    }
  }
  await optional("sitemap", async () => {
    const list = await read(() => g.sitemaps.list({ siteUrl }));
    const maps = [];
    for (const entry of list.sitemap ?? []) {
      if (entry.path !== host + "sitemap.xml") continue;
      const { lastDownloaded, lastSubmitted, errors, warnings, isPending } = await read(() =>
        g.sitemaps.get({ siteUrl, feedpath: entry.path }),
      );
      maps.push({ lastDownloaded, lastSubmitted, errors, warnings, isPending });
    }
    save("sitemap", maps);
  });
  const inspected = [];
  for (const inspectionUrl of urls)
    await optional("inspection-" + label(inspectionUrl), async () => {
      const res = await read(() =>
        g.urlInspection.index.inspect({ requestBody: { siteUrl, inspectionUrl } }),
      );
      const s = res.inspectionResult?.indexStatusResult ?? {};
      inspected.push({
        inspectionUrl,
        verdict: s.verdict,
        coverageState: s.coverageState,
        robotsTxtState: s.robotsTxtState,
        indexingState: s.indexingState,
        lastCrawlTime: s.lastCrawlTime,
        pageFetchState: s.pageFetchState,
        googleCanonical: sanitize("page", s.googleCanonical),
        userCanonical: sanitize("page", s.userCanonical),
      });
      save("inspection", inspected);
    });
  save("incomplete", failures);
  return failures;
}

async function main() {
  const { google } = await import("googleapis");
  const keyFile = realpathSync(process.env.CKW_GSC_KEY);
  if (
    keyFile.startsWith(realpathSync(process.cwd()) + sep) ||
    JSON.parse(readFileSync(keyFile, "utf8")).type !== "service_account"
  )
    throw new Error("Use an external service-account key");
  const auth = new google.auth.GoogleAuth({ keyFile, scopes: [scope] });
  const g = google.searchconsole({ version: "v1", auth });
  const args = process.argv.slice(2);
  if (!args.length) return console.log(await collect(g, [], null));
  const out = mkdtempSync(join(homedir(), "ckw-private-"));
  function save(name, rows) {
    const columns = [...new Set(rows.flatMap(Object.keys))];
    const quote = (x) =>
      '"' +
      String(x ?? "")
        .replace(/^[\s=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const csv = [columns, ...rows.map((r) => columns.map((k) => r[k]))]
      .map((row) => row.map(quote).join(","))
      .join("\n");
    writeFileSync(join(out, name + ".json"), JSON.stringify(rows), { mode: 0o600 });
    writeFileSync(join(out, name + ".csv"), csv, { mode: 0o600 });
  }
  const failed = await collect(g, args, save);
  console.log("Private output", out, "Incomplete reports", failed.length);
  if (failed.length) process.exitCode = 2;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  main().catch((e) => {
    console.error(
      "GSC read stopped. Verify googleapis, external key, permissions, dates and quota. HTTP",
      e.response?.status ?? "unavailable",
    );
    process.exitCode = 1;
  });
