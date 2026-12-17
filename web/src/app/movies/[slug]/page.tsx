import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment, Suspense } from "react";
import { DetailBackdrop } from "../../../components/DetailBackdrop";
import { JsonLdScript } from "../../../components/JsonLdScript";
import { MovieFlight } from "../../../components/MovieFlight";
import {
  MovieShowtimes,
  MovieShowtimesStatic,
  type MovieShowtimesInitial,
  type MovieShowtimesPayload,
} from "../../../components/MovieShowtimes";
import { runtimeLabel } from "../../../components/MovieCard";
import { Poster } from "../../../components/Poster";
import { LANGUAGE_NAMES, label, shownGenres } from "../../../features/movies/filters";
import { hasSharpBackdrop } from "../../../features/movies/hero";
import { ApiRequestError, serverGet, serverGetOrNull } from "../../../lib/api";
import { posterUrl } from "../../../lib/images";
import { movieJsonLd } from "../../../lib/seo";
import { addDays, pktDate } from "../../../lib/time";
import type { DayInfo, Envelope, Movie } from "../../../lib/types";
import { MAIN_ID } from "../../../lib/site";

/**
 * Movie details (plan §9.3, P3-07; design.md §0.6, M10): ISR 300 s. A full-width header over
 * the movie's TMDB backdrop (or a blurred copy of its poster), with the hero poster
 * (w342/w780), the title, one facts line (runtime · language · genres · certificate · year),
 * the synopsis cut to 2 lines with "More", and the trailer as a text link; the showtimes follow
 * at once. One image has `fetchpriority="high"`: the backdrop when it is shown, else the poster.
 * Today's showtimes in all cities (tomorrow's when none are left today) are in the HTML, so
 * search engines see them and the cinema links (plan_seo.md SEO-05: they cannot load them
 * from `/api/`, which robots.txt disallows); the user's city and other days load in the
 * browser. ISR 300 s like the city and cinema pages, so the HTML's times stay fresh. An
 * unknown slug is the custom 404; an API failure is an error (ISR then keeps serving the last
 * good page); a showtimes failure only leaves them to the browser.
 */
export const revalidate = 300;

/** The header poster's width on screen (and so the file the browser picks for it). */
const HERO_POSTER_SIZES = "(min-width: 1024px) 220px, (min-width: 640px) 200px, 112px";

async function loadMovie(slug: string): Promise<Movie> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) notFound();
  try {
    return (await serverGet<Movie>(`movies/${slug}`, revalidate)).data;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: PageProps<"/movies/[slug]">): Promise<Metadata> {
  const movie = await loadMovie((await params).slug);
  // w342, not w780: social crawlers fetch it from the image Worker too (§11.3.4 budget).
  const image = movie.poster ? posterUrl(movie.poster.key, 342) : null;
  return {
    title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
    description: movie.synopsis?.slice(0, 160) ?? `Showtimes for ${movie.title} in Pakistan.`,
    alternates: { canonical: `/movies/${movie.slug}` },
    openGraph: {
      type: "video.movie",
      title: movie.title,
      url: `/movies/${movie.slug}`,
      ...(movie.synopsis ? { description: movie.synopsis.slice(0, 200) } : {}),
      ...(image ? { images: [{ url: image, width: 342 }] } : {}),
    },
  };
}

/**
 * Today's showtimes in all cities, or tomorrow's when none are left today (late evening), and
 * the dates with shows (the day strip).
 */
async function loadShowtimes(slug: string): Promise<MovieShowtimesInitial> {
  const load = (date: string) =>
    serverGetOrNull<MovieShowtimesPayload>(`movies/${slug}/showtimes?date=${date}`, revalidate);
  const [todays, dates] = await Promise.all([
    load(pktDate()),
    serverGetOrNull<DayInfo[]>(`days?movie=${slug}`, revalidate),
  ]);
  const tomorrows = todays?.data.cinemas.length === 0 ? await load(addDays(pktDate(), 1)) : null;
  const days = [todays, tomorrows].filter((d): d is Envelope<MovieShowtimesPayload> => d !== null);
  return { days, dates: Array.isArray(dates?.data) ? dates.data.map((d) => d.date) : null };
}

/** A synopsis longer than this gets "More" (about two lines on a phone). */
const SYNOPSIS_FOLD = 110;

export default async function MoviePage({ params }: PageProps<"/movies/[slug]">) {
  const movie = await loadMovie((await params).slug);
  const initial = await loadShowtimes(movie.slug);
  const languages = movie.languages
    .filter((l) => l !== "other")
    .map((l) => LANGUAGE_NAMES[l] ?? l)
    .join(", ");
  const facts = [
    runtimeLabel(movie.runtimeMin),
    languages || null,
    shownGenres(movie.genres)
      .map((g) => label("genre", g))
      .join(", ") || null,
    movie.rating.certification ? `Rated ${movie.rating.certification}` : null,
    movie.year ? String(movie.year) : null,
  ].filter((f): f is string => f !== null);

  const sharpBackdrop = hasSharpBackdrop(movie.backdrop);

  return (
    <main id={MAIN_ID} tabIndex={-1} className="flex w-full flex-col pb-8">
      <JsonLdScript data={movieJsonLd(movie)} />
      {/* The detail header (figma-redesign-plan.md, PR 4): full width and up behind the
          floating nav, over the TMDB backdrop when it is sharp, else a blurred copy of the
          poster (DetailBackdrop). The backdrop, when shown, is the high-priority image. */}
      <section aria-labelledby="movie-title" className="detail-hero">
        <MovieFlight slug={movie.slug} />
        <DetailBackdrop
          backdrop={movie.backdrop}
          poster={movie.poster ?? undefined}
          posterSizes={HERO_POSTER_SIZES}
        />
        <div className="detail-inner">
          <div className="detail-poster">
            <Poster
              poster={movie.poster}
              title={movie.title}
              set="hero"
              sizes={HERO_POSTER_SIZES}
              priority={!sharpBackdrop}
              eager
            />
          </div>
          <div className="detail-copy">
            {/* One span per word, so the title rises word by word (globals.css,
                "Entrances"); the spaces stay text, so it reads as one title. */}
            <h1 id="movie-title" className="detail-title">
              {movie.title.split(/\s+/).map((word, i) => (
                <Fragment key={i}>
                  {i > 0 ? " " : null}
                  <span className="detail-word">{word}</span>
                </Fragment>
              ))}
            </h1>
            {movie.originalTitle && movie.originalTitle !== movie.title ? (
              <p className="detail-original" lang="und" dir="auto">
                {movie.originalTitle}
              </p>
            ) : null}
            {facts.length > 0 ? <p className="detail-facts">{facts.join(" · ")}</p> : null}
            {movie.trailerUrl ? (
              <p className="m-0">
                <a
                  href={movie.trailerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="detail-trailer"
                >
                  Watch the trailer<span className="sr-only"> (opens in a new tab)</span>
                  <span aria-hidden="true"> ↗</span>
                </a>
              </p>
            ) : null}
          </div>
          {movie.synopsis ? (
            <div className="detail-synopsis">
              <p>{movie.synopsis}</p>
              {movie.synopsis.length > SYNOPSIS_FOLD ? (
                // CSS unclamps the text above while this is open (no script needed).
                <details>
                  <summary>
                    <span className="synopsis-more">More</span>
                    <span className="synopsis-less">Less</span>
                  </summary>
                </details>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <div className="detail-body mx-auto flex w-full max-w-(--container-max) flex-col gap-12 px-(--page-x)">
        <Suspense
          fallback={
            <MovieShowtimesStatic slug={movie.slug} title={movie.title} initial={initial} />
          }
        >
          <MovieShowtimes slug={movie.slug} title={movie.title} initial={initial} />
        </Suspense>
      </div>
    </main>
  );
}
