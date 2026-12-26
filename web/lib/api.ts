import { notFound } from "next/navigation";

/**
 * Ask our API for data. This runs on the server, never in the browser.
 * Next.js keeps each answer for 5 minutes, so the API is not asked again for every visitor.
 */
export async function getData<T>(path: string): Promise<T> {
  const response = await fetch(`${process.env.API_ORIGIN}/api/v1${path}`, {
    next: { revalidate: 300 },
  });
  if (response.status === 404) notFound(); // shows app/not-found.tsx
  if (!response.ok) throw new Error(`The API answered ${response.status}`); // shows app/error.tsx
  const body = await response.json();
  return body.data;
}

/** Makes "?city=lahore&date=2026-12-26" and leaves out empty values. */
export function makeQuery(values: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    if (value) query.set(name, value);
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

/** What Next.js gives a page for "?city=lahore". A repeated name gives a list. */
export type PageQuery = Promise<Record<string, string | string[] | undefined>>;

/** Reads one value from the address. */
export async function readQuery(query: PageQuery, name: string): Promise<string | undefined> {
  const value = (await query)[name];
  return typeof value === "string" ? value : undefined;
}
