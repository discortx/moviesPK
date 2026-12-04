#!/usr/bin/env node
// Daily watch-week check (plan P4-06, §21 "Data and operations"): public data only, no
// credentials. Prints the facts for today's row in docs/launch.md:
//   - freshness of every enabled cinema (hours since its last successful full run; §3.2: under
//     12 h nominal) and its status, from /api/v1/status;
//   - the last 24 h of scheduled scrape-full runs and failures (GitHub API, public repo);
//   - open [alert] and [digest] issues (the digest is the unmatched-titles queue);
//   - one production poster (200 image/webp; a HIT on the second request);
//   - site and API reachability.
//
//   node scripts/watch_day.mjs
//
// The GitHub API allows 60 anonymous requests an hour; this script makes 2.

const SITE = "https://moviespk-web.vercel.app";
const API = "https://moviespk-api.vercel.app/api/v1";
const REPO = "https://api.github.com/repos/discortx/moviesPK";
const IMAGES = "https://moviespk-img.moviespk.workers.dev/img";
const NOMINAL_HOURS = 12;

const now = new Date();
const pkt = (d) =>
  new Date(d.getTime() + 5 * 3600e3)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
const json = async (url) => {
  const res = await fetch(url, {
    headers: { "user-agent": "moviespk-watch-day" },
  });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
};
const problems = [];

console.log(
  `# Watch day ${pkt(now)} PKT (${now.toISOString().slice(0, 16)}Z)\n`,
);

// 1. Freshness per cinema
const status = (await json(`${API}/status`)).data;
console.log("## Freshness (enabled cinemas)");
let worst = 0;
for (const c of status) {
  const ageH = c.lastSuccessAt
    ? (now - new Date(c.lastSuccessAt)) / 3600e3
    : Infinity;
  worst = Math.max(worst, ageH);
  const flag = ageH >= NOMINAL_HOURS || c.status !== "ok" ? "  <-- check" : "";
  if (flag) problems.push(`${c.id}: ${c.status}, ${ageH.toFixed(1)} h`);
  console.log(
    `- ${c.id}: ${c.status}, last success ${ageH.toFixed(1)} h ago${flag}`,
  );
}
console.log(`Worst: ${worst.toFixed(1)} h (target under ${NOMINAL_HOURS} h)\n`);

// 2. Scheduled runs in the last 24 h
const since = new Date(now - 24 * 3600e3).toISOString();
// Only this workflow's runs: the repository-wide list is capped at 100 and health checks and
// CI would crowd the scrapes out of it.
const full = (
  await json(
    `${REPO}/actions/workflows/scrape-full.yml/runs?per_page=100&created=%3E${since}`,
  )
).workflow_runs.filter((r) => r.status === "completed");
const failed = full.filter((r) => r.conclusion === "failure");
console.log("## scrape-full, last 24 h");
console.log(`${full.length} runs, ${failed.length} failed`);
for (const r of failed) {
  problems.push(`scrape-full failed ${r.created_at}`);
  console.log(`- failed: ${r.created_at} ${r.html_url}`);
}
console.log("");

// 3. Open alert and digest issues
const issues = (await json(`${REPO}/issues?state=open&per_page=100`)).filter(
  (i) => !i.pull_request && /^\[(alert|digest)\]/.test(i.title),
);
console.log("## Open [alert] / [digest] issues");
if (!issues.length) console.log("none");
for (const i of issues) {
  if (i.title.startsWith("[alert]")) problems.push(`open: ${i.title}`);
  console.log(
    `- #${i.number} ${i.title} (opened ${i.created_at.slice(0, 10)})`,
  );
}
console.log("");

// 4. One production poster, twice
console.log("## Poster and reachability");
const today = pkt(now).slice(0, 10);
const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 864e5)
  .toISOString()
  .slice(0, 10);
let key = null;
for (const date of [today, tomorrow]) {
  const movies = (await json(`${API}/movies?city=lahore&date=${date}`)).data;
  key = movies.find((m) => m.poster)?.poster.key ?? null;
  if (key) break;
}
if (key) {
  const url = `${IMAGES}/${key}-w185.webp`;
  await fetch(url);
  const res = await fetch(url);
  const ok =
    res.status === 200 && res.headers.get("content-type") === "image/webp";
  if (!ok) problems.push(`poster ${res.status}`);
  console.log(
    `poster: ${res.status} ${res.headers.get("content-type")} ${res.headers.get("cf-cache-status")}`,
  );
} else console.log("poster: no poster in today's or tomorrow's Lahore list");
for (const [name, url] of [
  ["site /lahore", `${SITE}/lahore`],
  ["API /health", `${API}/health`],
]) {
  const res = await fetch(url);
  if (res.status !== 200) problems.push(`${name} ${res.status}`);
  console.log(`${name}: ${res.status}`);
}

// 5. Verdict line for the log
console.log("\n## Log row");
console.log(
  `| ${today} | ${worst.toFixed(1)} h | ${full.length} / ${failed.length} | ${
    issues.filter((i) => i.title.startsWith("[alert]")).length
  } alert, ${issues.filter((i) => i.title.startsWith("[digest]")).length} digest | ${
    problems.length ? "check: " + problems.join("; ") : "ok"
  } |`,
);
