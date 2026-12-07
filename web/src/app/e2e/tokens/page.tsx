import { notFound } from "next/navigation";
import Link from "next/link";
import { SeatLine } from "../../../components/SeatLine";
import { ShowtimeChip } from "../../../components/ShowtimeChip";
import type { SeatStatusValue, Showtime } from "../../../lib/types";

/**
 * Test-only page for the P3-04 contrast checks: every design token in use (body text,
 * muted text, links, the seat line and a showtime chip in every seat state) on the background
 * and the surface. Rendered only when
 * the server runs with `MOVIESPK_E2E=1`; a 404 everywhere else.
 */
export const dynamic = "force-dynamic";

const AS_OF = "2026-11-30T14:30:00Z";

const chip = (status: SeatStatusValue, i: number): Showtime => ({
  id: `tokens-${status}`,
  cinemaId: "tokens",
  movieId: "tokens",
  startsAt: `2026-11-30T1${4 + i}:30:00Z`,
  hall: "Screen 2",
  format: "3D",
  language: "ur",
  seats: { status, asOf: AS_OF },
  bookingUrl: "https://cinema.example/book",
  status: "active",
  cinema: { name: "Tokens Cinema", city: "lahore" },
  movie: { title: "Tokens", slug: "tokens", posterKey: null, genres: [] },
});
const STATES: SeatStatusValue[] = ["available", "filling", "sold_out", "unknown"];
const SHOWS = STATES.map(chip);

export default function Tokens() {
  if (process.env.MOVIESPK_E2E !== "1") notFound();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">Design tokens</h1>
      <p>Body text on the page background.</p>
      <p className="text-muted">Muted text on the page background.</p>
      <p>
        <Link href="/">A link on the page background</Link>
      </p>
      <section className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
        <p>Body text on a surface.</p>
        <p className="text-muted">Muted text on a surface.</p>
        <Link href="/">A link on a surface</Link>
        <SeatLine seatsEnabled showtimes={SHOWS} />
        <SeatLine seatsEnabled={false} showtimes={SHOWS} />
        <ul className="flex flex-wrap gap-2">
          {SHOWS.map((s) => (
            <ShowtimeChip key={s.id} show={s} bookOn="Cinepax" />
          ))}
        </ul>
      </section>
    </main>
  );
}
