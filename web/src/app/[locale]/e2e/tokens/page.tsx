import { notFound } from "next/navigation";
import { Link } from "../../../../components/LocaleLink";
import { SeatLine } from "../../../../components/SeatLine";
import { ShowtimeChip } from "../../../../components/ShowtimeChip";
import type { SeatStatusValue, Showtime } from "../../../../lib/types";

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

/** The redesign's shared controls (globals.css, components layer), in every resting state. */
function Controls({ where }: { where: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2" data-controls={where}>
      <a className="btn btn-primary" href="#primary">
        Primary
      </a>
      <button type="button" className="btn btn-secondary">
        Secondary
      </button>
      <button type="button" className="btn btn-ghost">
        Ghost
      </button>
      <button type="button" className="chip" aria-pressed="false">
        Drama <span className="chip-count">3</span>
      </button>
      <button type="button" className="chip" aria-pressed="true">
        Action <span className="chip-count">4</span>
      </button>
    </div>
  );
}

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
      <p className="eyebrow">An eyebrow label</p>
      <p className="text-display uppercase">Display</p>
      <p className="text-title">Page title</p>
      <p className="text-section">Section heading</p>
      <Controls where="background" />
      <section className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
        <Controls where="surface" />
        <p>Body text on a surface.</p>
        <p className="text-muted">Muted text on a surface.</p>
        <Link href="/">A link on a surface</Link>
        {/* Seat states are drawn here whatever SEATS_ENABLED says, so their contrast stays checked. */}
        <SeatLine seatsEnabled showtimes={SHOWS} shown />
        <SeatLine seatsEnabled={false} showtimes={SHOWS} shown />
        <ul className="flex flex-wrap gap-2">
          {SHOWS.map((s) => (
            <ShowtimeChip key={s.id} show={s} cinemaName="Cinepax Packages Mall" seatsShown />
          ))}
        </ul>
      </section>
    </main>
  );
}
