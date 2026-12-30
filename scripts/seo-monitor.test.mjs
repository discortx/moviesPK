import { test } from "node:test";
import assert from "node:assert/strict";
import { inventory, inspect, languageErrors, venueAlerts } from "./seo-monitor.mjs";
const root = "https://cinema.wadi.pk/";
test("monitor separates venue age from successful jobs and flags coverage loss", () => {
  const row = (id, value) =>
    '<tr><th><a href="/cinemas/' + id + '">Branch</a>Check succeeded</th><td><span>' +
    value + "</span></td></tr>";
  const urls = ["a", "b", "c"].map(id => root + "cinemas/" + id);
  const alerts = venueAlerts(row("a","Check succeeded") + row("b","Schedule may be outdated"), urls);
  assert.deepEqual(alerts, { [urls[1]]:["stale venue"], [urls[2]]:["missing venue status"] });
  assert.ok(venueAlerts("", urls)[root + "status"]);
  assert.ok(venueAlerts(row("a","No shows listed"), urls)[root + "status"]);
});
const pair =
  "<urlset><url><loc>" + root + "</loc></url><url><loc>" + root + "ur</loc></url></urlset>";
test("checks regional alternates in both directions including an Urdu root", () => {
  const tags = ["en-PK", "ur-PK", "x-default"]
    .map(
      (lang) =>
        '<link rel="alternate" hrefLang="' +
        lang +
        '" href="' +
        root +
        (lang === "ur-PK" ? "ur" : "") +
        '">',
    )
    .join("");
  assert.deepEqual(languageErrors(tags, root + "ur"), []);
  assert.deepEqual(languageErrors(tags.replaceAll(root + '"', root.slice(0, -1) + '"'), root), []);
  assert.deepEqual(languageErrors(tags.replace(root + "ur", root), root), ["alternate ur-PK"]);
  assert.equal(languageErrors(tags, root + "ur/lahore").length, 3);
});
test("monitor detects lost pairs, wrong hosts, duplicates and major drops", () => {
  assert.equal(inventory(pair).length, 2);
  assert.throws(() => inventory(pair.replace(root + "ur", root + "fr")), /Missing Urdu/);
  assert.throws(() => inventory(pair.replace("cinema.wadi.pk", "example.org")));
  assert.throws(() => inventory(pair.replace(root + "ur", root)), /Invalid sitemap/);
  assert.throws(() => inventory(pair, [1, 2, 3, 4]));
});
test("monitor flags noindex, wrong canonical, and expired events", () => {
  const html = '<h1>Schedule</h1><link rel="canonical" href="' + root + '">';
  assert.deepEqual(inspect(html, root), []);
  assert.deepEqual(
    inspect(
      html +
        '<meta name="robots" content="noindex"><script type="application/ld+json">{"@type":"ScreeningEvent","startDate":"2000-01-01T00:00:00Z"}</script>',
      root + "movies",
    ),
    ["canonical", "noindex", "expired event"],
  );
});
