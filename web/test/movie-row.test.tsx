import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { MovieRow } from "../src/components/MovieRow";

/** A row 1000px wide holding 2500px of cards. Urdu rows scroll to negative places. */
function row(direction: "ltr" | "rtl") {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {} }));
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(2500);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
  render(
    <div style={{ direction }}>
      <MovieRow title="Action">
        <li>One</li>
      </MovieRow>
    </div>,
  );
  const list = screen.getByRole("list");
  list.style.direction = direction;
  const scrollBy = vi.fn();
  list.scrollBy = scrollBy;
  const [back, on] = screen.getAllByRole<HTMLButtonElement>("button");
  const at = (left: number) =>
    act(() => {
      list.scrollLeft = left;
      fireEvent.scroll(list);
    });
  return { back: back!, on: on!, at, scrollBy };
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test.each([
  ["ltr", 1],
  ["rtl", -1],
] as const)("the arrows slide and stop at both ends (%s)", (direction, line) => {
  const { back, on, at, scrollBy } = row(direction);
  expect(back.disabled).toBe(true);
  expect(on.disabled).toBe(false);
  fireEvent.click(on);
  expect(scrollBy).toHaveBeenLastCalledWith({ left: line * 850, behavior: "smooth" });
  at(line * 850);
  expect(back.disabled).toBe(false);
  expect(on.disabled).toBe(false);
  fireEvent.click(back);
  expect(scrollBy).toHaveBeenLastCalledWith({ left: line * -850, behavior: "smooth" });
  at(line * 1500);
  expect(on.disabled).toBe(true);
  expect(back.disabled).toBe(false);
});
