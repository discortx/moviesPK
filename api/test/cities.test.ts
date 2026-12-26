import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CITIES } from "../src/cities.js";

it("has the same cities as the scraper", () => {
  const file = new URL("../../shared/constants/cities.json", import.meta.url);
  expect(CITIES).toEqual(JSON.parse(readFileSync(file, "utf8")));
});
