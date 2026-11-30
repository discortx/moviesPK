import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JsonLdScript } from "../../../components/JsonLdScript";
import { MovieShowtimes } from "../../../components/MovieShowtimes";
import { Poster } from "../../../components/Poster";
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
  const facts = [
    movie.year ? String(movie.year) : null,
    movie.runtimeMin ? `${Math.floor(movie.runtimeMin / 60)} h ${movie.runtimeMin % 60} min` : null,
    movie.rating.certification ? `Rated ${movie.rating.certification}` : null,
    movie.languages
      .filter((l) => l !== "other")
      .map((l) => LANGUAGE_NAMES[l] ?? l)
      .join(", ") || null,
  ].filter((f): f is string => f !== null);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <JsonLdScript data={movieJsonLd(movie)} />
      <article className="grid gap-6 sm:grid-cols-[minmax(0,220px)_1fr]">
        <div className="mx-auto w-48 sm:w-full">
          <Poster
            poster={movie.poster}
            title={movie.title}
            set="hero"
            sizes="(min-width: 640px) 220px, 192px"
            priority
          />
        </div>
        <div className="flex flex-col gap-3">
          <h1 className="text-2xl font-semibold sm:text-3xl">{movie.title}</h1>
          {movie.originalTitle && movie.originalTitle !== movie.title ? (
            <p className="text-muted" lang="und" dir="auto">
              {movie.originalTitle}
            </p>
          ) : null}
          {facts.length > 0 ? <p className="text-sm text-muted">{facts.join(" · ")}</p> : null}
          {movie.genres.length > 0 ? (
            <ul className="flex flex-wrap gap-2" aria-label="Genres">
              {movie.genres.map((g) => (
                <li key={g} className="rounded-full border border-border px-2 py-0.5 text-xs">
                  {g.replace(/-/g, " ")}
                </li>
              ))}
            </ul>
          ) : null}
          {movie.synopsis ? <p className="max-w-prose">{movie.synopsis}</p> : null}
        </div>
      </article>

      <Suspense fallback={<p role="status">Loading showtimes…</p>}>
        <MovieShowtimes slug={movie.slug} title={movie.title} />
      </Suspense>
    </main>
  );
}
