"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import type { Messages } from "../messages/en";
import { fill } from "../messages/format";
import { Link } from "./LocaleLink";
import { useId, useRef, type MouseEvent } from "react";
import { certification } from "../lib/schedule";
import { label, shownGenres } from "../features/movies/filters";
import { moviePageQuery } from "../lib/cities";
import { backdropUrl, posterSources, type PosterSet } from "../lib/images";
import type { Movie, Showtime } from "../lib/types";
import { runtimeLabel } from "../features/movies/facts";
import { Poster } from "./Poster";
import { canMorph, morphFrames, playMorph, stopMorph } from "./cardMorph";
import { armRecede } from "./cardMotion";
import { FlightPoster } from "./FlightPoster";
import { byVariant, ShowtimeGroups } from "./ShowtimeGroups";
import { useReveal } from "./useReveal";

/**
 * One cinema's movies with their shows, one card per movie (the cinema page; owner,
 * 2026-12-16). A card: a large poster, the title, the format as a round badge ("2D"),
 * "Language: English", one muted line (certificate, runtime, genre), then at most
 * `CARD_TIMES` time pills on the light fill. When the movie has more shows, an "All N
 * showtimes" button opens a dialog with the same card head and every time.
 *
 * The pills keep everything the booking path needs (design.md §0.6): the hall as a second
 * line, the ↗, and a full accessible name. A movie in one variant has its format and language
 * in the card head only; a movie in several keeps a label over each group of pills.
 *
 * Every movie shows its poster, however long the programme. They load lazily, so one far down
 * the page is requested only when someone scrolls near it. The dialog's poster is the same
 * file, and a closed dialog loads nothing.
 *
 * Behind the head: the movie's backdrop, faded. A movie without one gets its poster there, the
 * same file at the same size, so the browser asks for nothing more.
 *
 * Opening a movie from a card flies its poster to the movie page and Back flies it home, as on
 * the poster grids (design.md M18; cardMotion.ts, FlightPoster.tsx). The card's place is
 * {@link PLACE}: a cinema has one card per movie. Only the card carries the poster's shared
 * name, never the copy of the head in the dialog (a name is on the page once).
 */
/** Where these cards sit on the page, for the card the poster flies from and back to. */
const PLACE = "cinema";

export interface MovieShows {
  movie: Movie;
  showtimes: Showtime[];
}

/** How wide a card's poster is drawn; its copy behind the head says the same, to pick the same file. */
const CARD_POSTER_SIZES = "(min-width: 640px) 150px, 112px";

/** How many time pills a card shows before "All N showtimes". */
export const CARD_TIMES = 3;

/** "Rated U", "2h 6m", "Comedy": certification, runtime and top genre, when known. */
function facts(movie: Movie, msg: Messages): string[] {
  const certificate = certification(movie.rating.certification);
  const genre = shownGenres(movie.genres)[0];
  return [
    certificate ? fill(msg.rated, { certificate }) : null,
    runtimeLabel(movie.runtimeMin, msg),
    genre ? label("genre", genre, msg) : null,
  ].filter((f): f is string => f !== null && f !== "");
}

/** The distinct known formats and languages of the shows, in the order of their first show. */
export function variantsOf(
  shows: readonly Showtime[],
  msg: Messages,
): { formats: string[]; languages: string[] } {
  const formats = new Set<string>();
  const languages = new Set<string>();
  for (const s of [...shows].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    if (s.format && s.format !== "other") formats.add(s.format);
    if (s.language && s.language !== "other")
      languages.add(msg.languages[s.language] ?? s.language);
  }
  return { formats: [...formats], languages: [...languages] };
}

/** The card head: poster, title, format badges, language and the facts line. */
function CardHead({
  movie,
  shows,
  posterSet,
  Heading,
  headingId,
  linkQuery,
  morph = false,
}: {
  movie: Movie;
  shows: readonly Showtime[];
  posterSet: PosterSet;
  Heading: "h2" | "h3" | "h4";
  headingId?: string;
  linkQuery: string;
  /** The card (not the dialog's copy): its links start the poster's flight. */
  morph?: boolean;
}) {
  const msg = useMessages();
  const { formats, languages } = variantsOf(shows, msg);
  const meta = facts(movie, msg);
  const href = `/movies/${movie.slug}${linkQuery}`;
  // A plain click on either link notes this card as the one the poster leaves from.
  const arm = morph
    ? (e: MouseEvent<HTMLAnchorElement>) => armRecede(e.currentTarget.closest("li"), e)
    : undefined;
  // The frame is what flies, not the link around it: the cinema page's entrance (the poster
  // lifts out with a turn, globals.css) plays on the link, and a named element's picture would
  // carry it into the flight.
  const frame = (
    <span className="cine-card-poster-frame">
      <Poster poster={movie.poster} title={movie.title} set={posterSet} sizes={CARD_POSTER_SIZES} />
    </span>
  );
  return (
    <>
      {/* The title is the movie's link for keyboards and screen readers; the poster is the
          same link for a pointer only. */}
      <Link href={href} tabIndex={-1} aria-hidden="true" className="cine-card-poster" onClick={arm}>
        {morph ? (
          <FlightPoster slug={movie.slug} place={PLACE}>
            {frame}
          </FlightPoster>
        ) : (
          frame
        )}
      </Link>
      <div className="cine-card-info">
        <Heading id={headingId} className="cine-card-title">
          <Link href={href} onClick={arm}>
            <bdi>{movie.title}</bdi>
          </Link>
        </Heading>
        {formats.length > 0 ? (
          <ul aria-label={msg.formats} className="cine-card-badges">
            {formats.map((f) => (
              <li key={f} className="format-badge">
                {f}
              </li>
            ))}
          </ul>
        ) : null}
        {languages.length > 0 ? (
          <p className="cine-card-language">
            <span className="text-muted">{msg.cinema.language}</span>{" "}
            {languages.join(msg.listComma)}
          </p>
        ) : null}
        {meta.length > 0 ? (
          <ul aria-label={msg.details} className="programme-card-meta">
            {meta.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}

function CinemaMovieCard({
  movie,
  showtimes,
  posterSet,
  Heading,
  cinemaName,
  linkQuery,
}: MovieShows & {
  posterSet: PosterSet;
  Heading: "h2" | "h3" | "h4";
  cinemaName: string;
  linkQuery: string;
}) {
  const id = useId();
  const msg = useMessages();
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLLIElement>(null);
  const closing = useRef(false);
  const sorted = [...showtimes].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const labels = byVariant(sorted, msg).length > 1;
  const more = sorted.length > CARD_TIMES;
  const listLabel = fill(msg.cinema.listOf, { title: movie.title });
  const still = movie.backdrop
    ? backdropUrl(movie.backdrop.key, movie.backdrop.phone ? 640 : 780)
    : null;
  const posterCopy = !still && movie.poster ? posterSources(movie.poster.key, posterSet) : null;

  // Opening and closing carry the card to the dialog and back (cardMorph.ts).
  const open = () => {
    const el = dialog.current;
    const li = card.current;
    const box = panel.current;
    if (!el || el.open) return;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", ""); // no <dialog> support (old browsers, jsdom)
    if (!li || !box || !canMorph(el)) return;
    // The card's slot stays in the grid, empty, while it is "in" the dialog.
    li.dataset.lifted = "";
    void playMorph(
      el,
      box,
      morphFrames(li.getBoundingClientRect(), box.getBoundingClientRect()),
      "normal",
    );
  };
  const close = () => {
    const el = dialog.current;
    const li = card.current;
    const box = panel.current;
    if (!el || closing.current) return;
    const finish = () => {
      closing.current = false;
      if (li) delete li.dataset.lifted;
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
    };
    if (!li || !box || !canMorph(el) || li.dataset.lifted === undefined) return finish();
    closing.current = true;
    stopMorph(el);
    void playMorph(
      el,
      box,
      morphFrames(li.getBoundingClientRect(), box.getBoundingClientRect()),
      "reverse",
    ).then(finish);
  };

  return (
    <li ref={card} className="cine-card" data-slug={movie.slug} data-place={PLACE}>
      {still ? (
        <span className="cine-card-backdrop">
          {/* eslint-disable-next-line @next/next/no-img-element -- smallest stored still for the blur */}
          <img
            key={still}
            src={still}
            alt=""
            loading="lazy"
            fetchPriority="low"
            onError={(event) => (event.currentTarget.hidden = true)}
          />
        </span>
      ) : posterCopy ? (
        <span className="cine-card-backdrop">
          {/* eslint-disable-next-line @next/next/no-img-element -- the poster's own file */}
          <img
            key={posterCopy.src}
            src={posterCopy.src}
            srcSet={posterCopy.srcSet}
            sizes={CARD_POSTER_SIZES}
            alt=""
            loading="lazy"
            fetchPriority="low"
            onError={(event) => (event.currentTarget.hidden = true)}
          />
        </span>
      ) : null}
      <CardHead
        movie={movie}
        shows={sorted}
        posterSet={posterSet}
        Heading={Heading}
        linkQuery={linkQuery}
        morph
      />
      <div className="cine-card-times">
        <ShowtimeGroups
          shows={sorted.slice(0, CARD_TIMES)}
          cinemaName={cinemaName}
          listLabel={listLabel}
          labels={labels}
        />
      </div>
      {more ? (
        <>
          <button
            type="button"
            className="cine-card-more"
            aria-haspopup="dialog"
            aria-label={fill(msg.cinema.allOf, { n: sorted.length, title: movie.title })}
            onClick={open}
          >
            {fill(msg.cinema.all, { n: sorted.length })}
          </button>
          <dialog
            ref={dialog}
            aria-labelledby={`${id}-title`}
            className="cine-dialog"
            onClick={(e) => {
              // A click on the backdrop (the dialog itself, outside its panel) closes it.
              if (e.target === e.currentTarget) close();
            }}
            onCancel={(e) => {
              // Escape: close with the same motion instead of at once.
              e.preventDefault();
              close();
            }}
          >
            <div ref={panel} className="cine-dialog-panel">
              <div className="cine-dialog-body">
                <div className="cine-dialog-head">
                  <CardHead
                    movie={movie}
                    shows={sorted}
                    posterSet={posterSet}
                    Heading="h2"
                    headingId={`${id}-title`}
                    linkQuery={linkQuery}
                  />
                </div>
                <div className="cine-card-times">
                  <ShowtimeGroups
                    shows={sorted}
                    cinemaName={cinemaName}
                    listLabel={listLabel}
                    labels={labels}
                  />
                </div>
              </div>
              <div className="sheet-foot">
                <span />
                {/* Focus starts on Close, not on the title's link. */}
                <button type="button" className="btn btn-primary" onClick={close} autoFocus>
                  {msg.close}
                </button>
              </div>
            </div>
          </dialog>
        </>
      ) : null}
    </li>
  );
}

export function CinemaProgramme({
  groups,
  posterSet,
  headingLevel = 3,
  cinemaName,
  linkCity = null,
  linkDate = null,
}: {
  groups: readonly MovieShows[];
  posterSet: PosterSet;
  headingLevel?: 2 | 3 | 4;
  /** The cinema, for the chips' accessible names. */
  cinemaName: string;
  /** The city and day the movie links carry; null leaves them clean. */
  linkCity?: string | null;
  linkDate?: string | null;
}) {
  const Heading = `h${headingLevel}` as const;
  const list = useRef<HTMLUListElement>(null);
  useReveal(list, ":scope > li");
  return (
    <ul ref={list} className="cine-cards">
      {groups.map(({ movie, showtimes }) => (
        <CinemaMovieCard
          key={movie.id}
          movie={movie}
          showtimes={showtimes}
          posterSet={posterSet}
          Heading={Heading}
          cinemaName={cinemaName}
          linkQuery={moviePageQuery(linkCity, linkDate)}
        />
      ))}
    </ul>
  );
}
