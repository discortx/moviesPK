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
import { posterUrl } from "../../../lib/images";
import { movieJsonLd } from "../../../lib/seo";
import type { Movie } from "../../../lib/types";

/**
 * Movie details (plan §9.3, P3-07): ISR 3600 s. The single hero poster (w342/w780,
 * `fetchpriority="high"`: the only one on the site); showtimes load in the browser for the
 * user's city and date. An unknown slug is the custom 404; an API failure is an error (ISR
 * then keeps serving the last good page).
 */
export const revalidate = 3600;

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

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-8">
      <JsonLdScript data={movieJsonLd(movie)} />
      {/* ui.md §4.1: split on the web, compact on a phone (a smaller poster beside the title,
          the synopsis folded). The one high-priority poster on the site. */}
      <article className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-4 gap-y-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:grid-rows-[auto_1fr] sm:gap-x-8">
        <div className="sm:row-span-2">
          <Poster
            poster={movie.poster}
            title={movie.title}
            set="hero"
            sizes="(min-width: 640px) 220px, 112px"
            priority
          />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <h1 className="text-2xl font-semibold [overflow-wrap:break-word] sm:text-4xl">
            {movie.title}
          </h1>
          {movie.originalTitle && movie.originalTitle !== movie.title ? (
            <p className="text-muted" lang="und" dir="auto">
              {movie.originalTitle}
            </p>
          ) : null}
          {facts.length > 0 ? (
            <ul aria-label="Details" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              {facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          ) : null}
          {movie.genres.length > 0 ? (
            <ul className="flex flex-wrap gap-2" aria-label="Genres">
              {movie.genres.map((g) => (
                <li
                  key={g}
                  className="rounded-full border border-border px-2.5 py-0.5 text-xs capitalize"
                >
                  {g.replace(/-/g, " ")}
                </li>
              ))}
            </ul>
          ) : null}
          <p>
            <a
              href="#showtimes"
              className="inline-flex min-h-11 items-center rounded-full bg-foreground px-5 font-medium text-background no-underline hover:opacity-85 active:scale-[0.98]"
            >
              Showtimes
            </a>
          </p>
        </div>
        {movie.synopsis ? (
          <details className="synopsis col-span-2 sm:col-span-1 sm:col-start-2">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Synopsis</summary>
            <p className="max-w-prose leading-relaxed">{movie.synopsis}</p>
          </details>
        ) : null}
      </article>

      <Suspense fallback={<ShowtimesSkeleton />}>
        <MovieShowtimes slug={movie.slug} title={movie.title} />
      </Suspense>
    </main>
  );
}
