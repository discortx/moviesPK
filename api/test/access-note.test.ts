// A cinema that is not open to the public carries an optional accessNote ("Members and their
// guests only"). The API passes it through unchanged; public cinemas have no such key at all.
import { describe, expect, it } from "vitest";
import { cinemaItem } from "../src/lib/serialize.js";
import { CinemaResponse } from "../src/schemas/contract.js";

function stored(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    _id: "example-club-cinema",
    chain: "Example Club",
    name: "Example Club Cinema",
    city: "lahore",
    address: "Example Club, Lahore",
    location: { type: "Point", coordinates: [74.35692, 31.47169] },
    websiteUrl: "https://club.example",
    facilities: [],
    enabled: true,
    seatsEnabled: false,
    health: { status: "ok" },
    createdAt: new Date("2026-12-20T00:00:00Z"),
    updatedAt: new Date("2026-12-20T00:00:00Z"),
    ...extra,
  };
}

describe("accessNote", () => {
  it("is passed through for a restricted cinema, and the item fits the contract", () => {
    const item = cinemaItem(stored({ accessNote: "Members and their guests only" }));
    expect(item.accessNote).toBe("Members and their guests only");
    expect(CinemaResponse.parse(item).accessNote).toBe("Members and their guests only");
  });

  it("is absent for a public cinema: no key, not an empty string", () => {
    const item = cinemaItem(stored());
    expect("accessNote" in item).toBe(false);
    CinemaResponse.parse(item);
  });

  it("is limited to 60 characters by the contract", () => {
    expect(() =>
      CinemaResponse.parse(cinemaItem(stored({ accessNote: "x".repeat(61) }))),
    ).toThrow();
    expect(() => CinemaResponse.parse(cinemaItem(stored({ accessNote: "" })))).toThrow();
  });
});
