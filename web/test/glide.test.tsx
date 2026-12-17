import { act, cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

/**
 * useGlide (owner, 2026-12-17): one fill behind a pill group slides to the chosen pill.
 * jsdom has no layout, so each element's box comes from its `data-box` ("x y w h"), relative
 * to the positioned group.
 */

const { useGlide } = await import("../src/components/useGlide");

const box = (el: HTMLElement) => (el.dataset.box ?? "0 0 0 0").split(" ").map(Number);
beforeAll(() => {
  const def = (name: string, get: (el: HTMLElement) => unknown) =>
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: HTMLElement) {
        return get(this);
      },
    });
  def("offsetLeft", (el) => box(el)[0]);
  def("offsetTop", (el) => box(el)[1]);
  def("offsetWidth", (el) => box(el)[2]);
  def("offsetHeight", (el) => box(el)[3]);
  // Every pill is placed relative to the group (`.glide`).
  def("offsetParent", (el) => el.closest(".glide") ?? null);
});
afterEach(cleanup);

function Group({ hidden = false }: { hidden?: boolean }) {
  const [chosen, setChosen] = useState("a");
  const ref = useGlide<HTMLDivElement>('[aria-pressed="true"]');
  const pill = (id: string, b: string) => (
    <button
      key={id}
      type="button"
      data-box={hidden ? "0 0 0 0" : b}
      aria-pressed={chosen === id}
      onClick={() => setChosen(id)}
      style={{ borderRadius: "999px" }}
    >
      {id}
    </button>
  );
  return (
    <div ref={ref} className="glide" data-testid="group">
      <span className="glider" aria-hidden="true" />
      {pill("a", "0 0 60 44")}
      {pill("b", "68 0 90 44")}
      {pill("c", "0 52 120 44")}
    </div>
  );
}

describe("useGlide", () => {
  it("places the fill on the chosen pill, then moves it to the next one picked", async () => {
    render(<Group />);
    const group = screen.getByTestId("group");
    const glider = group.querySelector(".glider") as HTMLElement;
    expect(group.hasAttribute("data-glide-on")).toBe(true); // the pill hands its fill over
    expect(glider.style.transform).toMatch(/^translate\(0px(, 0px)?\)$/);
    expect([glider.style.width, glider.style.height]).toEqual(["60px", "44px"]);
    expect(glider.style.borderRadius).toBe("999px");
    // The first placement has no motion; it may slide from the next frame on.
    expect(group.hasAttribute("data-glide-ready")).toBe(false);
    await act(() => new Promise((r) => requestAnimationFrame(() => r(undefined))));
    expect(group.hasAttribute("data-glide-ready")).toBe(true);
    // A pill on the next line (the filter sheet's rows wrap): it moves in both axes.
    act(() => screen.getByRole("button", { name: "c" }).click());
    expect(glider.style.transform).toBe("translate(0px, 52px)");
    expect(glider.style.width).toBe("120px");
    act(() => screen.getByRole("button", { name: "b" }).click());
    expect(glider.style.transform).toMatch(/^translate\(68px(, 0px)?\)$/);
  });

  it("a group not laid out (a closed dialog): the chosen pill keeps its own fill", () => {
    render(<Group hidden />);
    const group = screen.getByTestId("group");
    expect(group.hasAttribute("data-glide-on")).toBe(false);
    expect(group.hasAttribute("data-glide")).toBe(false);
  });
});
