import assert from "node:assert/strict";
import test from "node:test";
import { collect, compare, request, sanitize } from "./seo-gsc.mjs";
const property = "sc-domain:wadi.pk";
const url = "https://cinema.wadi.pk/movies";
const wait = async () => {};
const error = (status) => Object.assign(new Error(), { response: { status } });

test("only authorized cinema traffic, isolated optional failures and no raw queries", async () => {
  const saved = {};
  const g = {
    sites: {
      list: async () => ({
        data: { siteEntry: [{ siteUrl: property, permissionLevel: "siteFullUser" }] },
      }),
    },
    sitemaps: { list: async () => ({ data: {} }) },
    searchanalytics: {
      query: async ({ requestBody: b }) => {
        assert.equal(b.dataState, "final");
        assert.equal(
          b.dimensionFilterGroups[0].filters[0].expression,
          "^https://cinema\\.wadi\\.pk/",
        );
        if (b.type === "news") throw error(400);
        return {
          data: {
            rows:
              b.dimensions.join() === "date,query"
                ? [{ keys: ["2026-12-13", "sensitive search"] }]
                : [],
          },
        };
      },
    },
  };
  const args = [property, "2026-12-12", "2026-12-16"];
  await collect(
    g,
    args,
    (k, v) => {
      saved[k] = v;
    },
    wait,
  );
  assert.equal(saved.incomplete.length, 1);
  assert.ok(saved["googleNews-date"]);
  assert.ok(saved.sitemap);
  assert.ok(!JSON.stringify(saved).includes("sensitive"));
  await assert.rejects(collect(g, [...args, "https://wadi.pk/"], null, wait));
  await assert.rejects(collect(g, ["https://cinema.wadi.pk/", ...args.slice(1)], null, wait));
});
test("variants remain distinct and high-risk values are hidden", () => {
  const one = sanitize("page", url + "?city=lahore&q=secret");
  assert.match(one, /city=lahore/);
  assert.ok(!one.includes("secret"));
  assert.notEqual(one, sanitize("page", url + "?city=lahore&q=secret2"));
  assert.equal(
    compare([
      { date: "2026-12-13", clicks: 1, impressions: 2, position: 3 },
      { date: "2026-12-14", clicks: 0, impressions: 4, position: 6 },
    ])[0].position,
    5,
  );
});
test("bounded backoff respects quota failures", async () => {
  let attempts = 0;
  await assert.rejects(
    request(async () => {
      attempts++;
      throw error(429);
    }, wait),
  );
  assert.equal(attempts, 4);
});
