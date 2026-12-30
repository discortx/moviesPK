// Contract fixtures for the proposed domain redirect. No live network calls.
import assert from "node:assert/strict";
import { test } from "node:test";

const legacy = "moviespk-web.vercel.app";
const destination = "https://cinema.wadi.pk";

function target(input) {
  const url = new URL(input);
  if (url.hostname !== legacy) return null;
  url.protocol = "https:";
  url.host = new URL(destination).host;
  url.pathname = url.pathname.replace(/^\/en(?=\/|$)/, "").replace(/\/+$/, "") || "/";
  if (["/near-me", "/ur/near-me"].includes(url.pathname)) {
    url.pathname = url.pathname.replace(/near-me$/, "cinemas");
    url.searchParams.set("near", "1");
  }
  return url.href;
}

test("only the former hostname maps to the matching clean destination", () => {
  for (const path of [
    "/",
    "/lahore",
    "/karachi",
    "/movies",
    "/movies/dune-part-three",
    "/cinemas/cue-gulberg-lahore",
    "/ur",
    "/ur/movies/dune-part-three",
    "/movies?city=lahore&lang=ur%2Cpa",
    "/does-not-exist",
  ]) {
    for (const scheme of ["http", "https"]) {
      const next = target(scheme + "://" + legacy + path);
      assert.equal(next, destination + path);
      assert.equal(target(next), null);
    }
  }
  assert.equal(
    target("https://" + legacy + "/en/movies/?city=lahore"),
    destination + "/movies?city=lahore",
  );
  assert.equal(target("https://" + legacy + "/ur/near-me/"), destination + "/ur/cinemas?near=1");
  assert.equal(target("https://preview.vercel.app/"), null);
});
