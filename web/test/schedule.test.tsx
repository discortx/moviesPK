import { act, renderHook, render } from "@testing-library/react";
import { StaleNote } from "../src/components/StaleNote";
import { afterEach, describe, expect, it, vi } from "vitest";
import { active, certification, remaining, scheduleState } from "../src/lib/schedule";
import { useScheduleClock } from "../src/features/time/useScheduleClock";
import { pktDate } from "../src/lib/time";
import type { Showtime } from "../src/lib/types";

const at = Date.parse("2026-12-29T15:14:59Z");
const old = "2026-12-20T18:40:00Z";
const start = "2026-12-29T15:15:00Z";
const show = (startsAt: string) =>
  ({ startsAt, status: "active", bookingUrl: "https://example.test/" }) as Showtime;

afterEach(() => vi.useRealTimers());

describe("time-sensitive evidence", () => {
  it("expires a cold cached booking at its exact start and keeps the stored payload immutable", () => {
    const source = [{ showtimes: [show("2026-12-29T07:30:00Z"), show(start), show("invalid")] }];
    expect(remaining(source, at)[0]?.showtimes).toEqual([show(start)]);
    expect(remaining(source, at + 1000)).toEqual([]);
    expect(source[0]?.showtimes).toHaveLength(3);
    expect(active({ ...show(start), status: "cancelled" }, at)).toBe(false);
    expect(active(show(""), at)).toBe(false);
  });
  it("updates in an open tab, on focus after suspension and across PKT midnight", () => {
    vi.useFakeTimers({ now: at });
    const { result, unmount } = renderHook(() => useScheduleClock(at, [start]));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(at + 1000);
    vi.setSystemTime(Date.parse("2026-12-29T18:59:59Z"));
    act(() => window.dispatchEvent(new Event("focus")));
    expect(result.current).toBe(Date.now());
    act(() => vi.advanceTimersByTime(1000));
    expect(pktDate(new Date(result.current!))).toBe("2026-12-30");
    unmount();
  });
  it("never calls an old nonempty feed fresh solely on the last run result", () => {
    const v = { status: "ok" as const, lastScrapedAt: old, runs: [] };
    expect(scheduleState(v, at)).toBe("stale");
    expect(scheduleState({ ...v, status: "partial" }, at)).toBe("stale");
    expect(scheduleState({ ...v, lastScrapedAt: "" }, at)).toBe("unknown");
    const last = { job: "full", status: "ok", listed: 0, finishedAt: new Date(at).toISOString() };
    expect(scheduleState({ ...v, runs: [last] }, at)).toBe("empty");
    expect(scheduleState({ ...v, runs: [{ ...last, status: "failed" }] }, at)).toBe("failed");
    expect(scheduleState({ ...v, runs: [{ ...last, status: "blocked" }] }, at)).toBe("review");
    expect(scheduleState({ ...v, lastScrapedAt: last.finishedAt }, at)).toBe("ok");
  });
  it("warns an open page when a venue crosses the six-hour threshold", () => {
    vi.useFakeTimers({ now: Date.parse(start) });
    const { container, unmount } = render(<StaleNote lastScrapedAt="2026-12-29T09:15:00Z" />);
    expect(container.textContent).toBe("");
    act(() => vi.advanceTimersByTime(60000));
    expect(container.textContent).toContain("2:15 PM");
    unmount();
  });
  it("does not expand ambiguous ratings", () => {
    expect(certification("PG1")).toBeUndefined();
    expect(certification("PG-13")).toBe("PG-13");
    expect(certification()).toBeUndefined();
  });
});
