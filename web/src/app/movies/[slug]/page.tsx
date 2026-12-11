import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JsonLdScript } from "../../../components/JsonLdScript";
import { MovieShowtimes } from "../../../components/MovieShowtimes";
import { runtimeLabel } from "../../../components/MovieCard";
import { Poster } from "../../../components/Poster";
import { ShowtimesSkeleton } from "../../../components/Skeleton";
import { LANGUAGE_NAMES } from "../../../features/movies/filters";
import { ApiRequestError, serverGet } from "../../../lib/api";
import { posterSources, posterUrl } from "../../../lib/images";
import { movieJsonLd } from "../../../lib/seo";
import type { Movie } from "../../../lib/types";

/**
 * Movie details (plan §9.3, P3-07; figma-redesign-plan.md, PR 4): ISR 3600 s. A full-width
 * header with the single hero poster (w342/w780, `fetchpriority="high"`: the only one on the
 * site), the title, facts, genres, synopsis and a Showtimes button; showtimes load in the
 * browser for the user's city and date. An unknown slug is the custom 404; an API failure is an error (ISR
 * then keeps serving the last good page).
 */
export const revalidate = 3600;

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

export default async function MoviePage({ params }: PageProps<"/movies/[slug]">) {
  const movie = await loadMovie((await params).slug);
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

  const ambience = movie.poster ? posterSources(movie.poster.key, "hero") : null;

  return (
    <main className="flex w-full flex-col pb-8">
      <JsonLdScript data={movieJsonLd(movie)} />
      {/* The detail header (figma-redesign-plan.md, PR 4): full width and up behind the
          floating nav, over a blurred copy of the poster. That copy has the poster's own
          srcset and sizes, so the browser picks the same file: one image request (plan
          §11.3.4), and the poster stays the one high-priority image. */}
      <section aria-labelledby="movie-title" className="detail-hero">
        {ambience ? (
          // eslint-disable-next-line @next/next/no-img-element -- the poster's file, blurred
          <img
            src={ambience.src}
            srcSet={ambience.srcSet}
            sizes={HERO_POSTER_SIZES}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="detail-ambience"
          />
        ) : null}
        <div className="detail-inner">
          <div className="detail-poster">
            <Poster
              poster={movie.poster}
              title={movie.title}
              set="hero"
              sizes={HERO_POSTER_SIZES}
              priority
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
            {movie.genres.length > 0 ? (
              <ul className="detail-tags" aria-label="Genres">
                {movie.genres.map((g) => (
                  <li key={g}>{g.replace(/-/g, " ")}</li>
                ))}
              </ul>
            ) : null}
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

      <div className="detail-body mx-auto flex w-full max-w-[96rem] flex-col gap-12 px-4">
        <Suspense fallback={<ShowtimesSkeleton />}>
          <MovieShowtimes slug={movie.slug} title={movie.title} />
        </Suspense>
      </div>
    </main>
  );
}
