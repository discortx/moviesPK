import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DetailBackdrop } from "../../../components/DetailBackdrop";
import { JsonLdScript } from "../../../components/JsonLdScript";
import {
  MovieShowtimes,
  MovieShowtimesStatic,
  type MovieShowtimesInitial,
  type MovieShowtimesPayload,
} from "../../../components/MovieShowtimes";
import { runtimeLabel } from "../../../components/MovieCard";
import { Poster } from "../../../components/Poster";
import { LANGUAGE_NAMES, shownGenres } from "../../../features/movies/filters";
import { hasSharpBackdrop } from "../../../features/movies/hero";
import { ApiRequestError, serverGet, serverGetOrNull } from "../../../lib/api";
import { CITIES } from "../../../lib/cities";
import { posterUrl } from "../../../lib/images";
import { movieJsonLd } from "../../../lib/seo";
import { addDays, pktDate } from "../../../lib/time";
import type { Envelope, Movie, MovieListItem } from "../../../lib/types";
import { MAIN_ID } from "../../../lib/site";

/**
 * Movie details (plan §9.3, P3-07; figma-redesign-plan.md, PR 4): ISR 300 s. A full-width
 * header over the movie's TMDB backdrop (or a blurred copy of its poster), with the hero
 * poster (w342/w780), the title, facts, genres, synopsis, where it is showing, and a Showtimes
 * button. One image has `fetchpriority="high"`: the backdrop when it is shown, else the poster.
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

/** Today's showtimes in all cities, or tomorrow's when none are left today (late evening). */
async function loadShowtimes(slug: string): Promise<MovieShowtimesInitial> {
  const load = (date: string) =>
    serverGetOrNull<MovieShowtimesPayload>(`movies/${slug}/showtimes?date=${date}`, revalidate);
  const todays = await load(pktDate());
  const tomorrows = todays?.data.cinemas.length === 0 ? await load(addDays(pktDate(), 1)) : null;
  const days = [todays, tomorrows].filter((d): d is Envelope<MovieShowtimesPayload> => d !== null);
  const shown = days.find((d) => d.data.cinemas.length > 0);
  const list = shown
    ? await serverGetOrNull<MovieListItem[]>(`movies?date=${shown.data.date}`, revalidate)
    : null;
  return { days, others: shown && list ? { date: shown.data.date, list } : null };
}

/** "and"-joined: A; A and B; A, B and C. */
function joined(items: ReactNode[]): ReactNode[] {
  return items.flatMap((item, i) =>
    i === 0 ? [item] : [i === items.length - 1 ? " and " : ", ", item],
  );
}

/**
 * "Showing today at 5 cinemas in Lahore, Karachi and Islamabad.", with each city linked to its
 * page: where the movie plays, from the server's data (nothing when it has no shows).
 */
function ShowingSummary({ initial }: { initial: MovieShowtimesInitial }) {
  const shown = initial.days.find((d) => d.data.cinemas.length > 0);
  if (!shown) return null;
  const cinemas = shown.data.cinemas;
  const cities = CITIES.filter((c) => cinemas.some((g) => g.cinema.city === c.slug));
  const day = shown.data.date === pktDate() ? "today" : "tomorrow";
  const count = `${cinemas.length} ${cinemas.length === 1 ? "cinema" : "cinemas"}`;
  return (
    <p className="detail-showing text-sm">
      Showing {day} at {count} in{" "}
      {joined(
        cities.map((c) => (
          <Link key={c.slug} href={`/${c.slug}`} className="underline underline-offset-2">
            {c.name}
          </Link>
        )),
      )}
      .
    </p>
  );
}

export default async function MoviePage({ params }: PageProps<"/movies/[slug]">) {
  const movie = await loadMovie((await params).slug);
  const initial = await loadShowtimes(movie.slug);
  const languages = movie.languages
    .filter((l) => l !== "other")
    .map((l) => LANGUAGE_NAMES[l] ?? l)
    .join(", ");
  const facts = [
    movie.year ? String(movie.year) : null,
    runtimeLabel(movie.runtimeMin),
    movie.rating.certification ? `Rated ${movie.rating.certification}` : null,
    languages || null,
  ].filter((f): f is string => f !== null);

  const sharpBackdrop = hasSharpBackdrop(movie.backdrop);

  return (
    <main id={MAIN_ID} tabIndex={-1} className="flex w-full flex-col pb-8">
      <JsonLdScript data={movieJsonLd(movie)} />
      {/* The detail header (figma-redesign-plan.md, PR 4): full width and up behind the
          floating nav, over the TMDB backdrop when it is sharp, else a blurred copy of the
          poster (DetailBackdrop). The backdrop, when shown, is the high-priority image. */}
      <section aria-labelledby="movie-title" className="detail-hero">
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
            <h1 id="movie-title" className="detail-title">
              {movie.title}
            </h1>
            {movie.originalTitle && movie.originalTitle !== movie.title ? (
              <p className="detail-original" lang="und" dir="auto">
                {movie.originalTitle}
              </p>
            ) : null}
            {facts.length > 0 ? (
              <ul aria-label="Details" className="detail-facts">
                {facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            ) : null}
            {shownGenres(movie.genres).length > 0 ? (
              <ul className="detail-tags" aria-label="Genres">
                {shownGenres(movie.genres).map((g) => (
                  <li key={g}>{g.replace(/-/g, " ")}</li>
                ))}
              </ul>
            ) : null}
            <ShowingSummary initial={initial} />
          </div>
          {movie.synopsis ? (
            <details className="synopsis detail-synopsis">
              <summary>Synopsis</summary>
              <p>{movie.synopsis}</p>
            </details>
          ) : null}
          <p className="detail-actions">
            <a href="#showtimes" className="btn btn-primary">
              Showtimes
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
            </a>
          </p>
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
