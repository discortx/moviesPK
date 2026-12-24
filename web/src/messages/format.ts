import { Fragment, createElement, type ReactNode } from "react";

/** Filling in the lines of en.ts and ur.ts. */

type Value = string | number;
const SLOT = /\{(\w+)\}/g;

/** "Movies in {city}" + { city: "Lahore" }. A slot with no value is left as it is. */
export function fill(text: string, values: Readonly<Record<string, Value>>): string {
  return text.replace(SLOT, (slot, name: string) => String(values[name] ?? slot));
}

/** The line for a number, with `{n}` and any other slot filled. */
export function plural(
  lines: { one: string; other: string },
  n: number,
  values: Readonly<Record<string, Value>> = {},
): string {
  return fill(n === 1 ? lines.one : lines.other, { ...values, n });
}

/** Like {@link fill}, with elements in the slots: a link, a `<time>`, a `<bdi>`. */
export function rich(text: string, values: Readonly<Record<string, ReactNode>>): ReactNode[] {
  return text
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part, i) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      return createElement(Fragment, { key: i }, name && name in values ? values[name] : part);
    });
}
