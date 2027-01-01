import type { Metadata } from "next";
import { localeOf, localPath } from "../../../../lib/locale";
import { messagesOf, pagesOf } from "../../../../messages";
import { fill } from "../../../../messages/format";
import { notFound } from "next/navigation";
import { certification, remaining } from "../../../../lib/schedule";
import { ViewTransition } from "react";
import { AnnouncedDates } from "../../../../components/AnnouncedDates";
import { DetailBackdrop } from "../../../../components/DetailBackdrop";
import { JsonLdScript } from "../../../../components/JsonLdScript";
import {
  MovieShowtimes,
  type MovieShowtimesInitial,
  type MovieShowtimesPayload,
} from "../../../../components/MovieShowtimes";
import { posterTransitionName, runtimeLabel } from "../../../../features/movies/facts";
import { BackLink, ShareButton } from "../../../../components/MovieHeroActions";
import { Poster } from "../../../../components/Poster";
import { label, shownGenres } from "../../../../features/movies/filters";
import { hasDetailBackdrop } from "../../../../features/movies/hero";
import { stillAhead } from "../../../../features/soon/soon";
import { ApiRequestError, FRESH, serverGet, serverGetOrNull } from "../../../../lib/api";
import { posterUrl } from "../../../../lib/images";
import { alternatesOf, metaDescription, movieJsonLd } from "../../../../lib/seo";
import { addDays, nowMs, pktDate } from "../../../../lib/time";
import type { DayInfo, Envelope, Movie } from "../../../../lib/types";
import { MAIN_ID } from "../../../../lib/site";

/**
 * Movie details (plan §9.3, P3-07; design.md §0.6, M10 and M20): rendered per request. A
 * cinematic header (the owner's design preview): the TMDB backdrop (or a blurred copy of its poster)
 * full width from behind the nav down past the buttons, fading into the page at the left and
 * the bottom; "← Back" at the top; the poster (300 px from 768 px) low on the left; beside it
 * the title (word by word as it arrives), the original title, pills (certificate, runtime,
 * year, genres, languages), the synopsis cut to 3 lines with "More", and Showtimes, Trailer
 * and Share. The showtimes follow. One image has `fetchpriority="high"`: the backdrop when it
 * is shown, else the poster.
 * Today's showtimes in all cities (tomorrow's when none are left today) are in the HTML, so
 * search engines see them and the cinema links (plan_seo.md SEO-05: they cannot load them
 * from `/api/`, which robots.txt disallows); the user's city and other days load in the
 * browser. The times are asked for anew for every visitor (`FRESH`), the movie's details at most
 * every 5 minutes. An unknown slug is the custom 404; an API failure is an error; a showtimes
 * failure only leaves them to the browser. A movie that is only announced (M34) has the chains'
 * dates in place of the showtimes.
 */
export const revalidate = 0;
/** The movie's details change rarely, so Next may keep a copy. */
const fetchSeconds = 300;

/** The header poster's width on screen (and so the file the browser picks for it). */
const HERO_POSTER_SIZES = "(min-width: 768px) 300px, 116px";

async function loadMovie(slug: string): Promise<Movie> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) notFound();
  try {
    return (await serverGet<Movie>(`movies/${slug}`, fetchSeconds)).data;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/movies/[slug]">): Promise<Metadata> {
  const { slug, ...rest } = await params;
  const movie = await loadMovie(slug);
  const locale = localeOf(rest);
  const t = pagesOf(locale).movie;
  const url = localPath(locale, `/movies/${movie.slug}`);
  // w342, not w780: social crawlers fetch it from the image Worker too (§11.3.4 budget).
  const soon = stillAhead(movie.announced, pktDate()).length > 0;
  const description = metaDescription(
    fill(soon ? t.soonDescription : t.description, { title: movie.title }),
  );
  // A purged stub is still useful as an address on a return. A failed lookup
  // is not evidence that its theatrical run ended.
  const dates =
    movie.nowShowing === false && !movie.poster && !movie.synopsis && !soon
      ? await serverGetOrNull<DayInfo[]>(`days?movie=${slug}`, FRESH)
      : null;
  const image = movie.poster ? posterUrl(movie.poster.key, 342) : null;
  return {
    title: fill(soon ? t.soonTitle : t.title, {
      title: movie.year ? `${movie.title} (${movie.year})` : movie.title,
    }),
    description,
    ...(dates?.data.length === 0 ? { robots: { index: false, follow: true } } : {}),
    alternates: alternatesOf(locale, `/movies/${movie.slug}`),
    openGraph: {
      type: "video.movie",
      title: movie.title,
      url,
      description,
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
    serverGetOrNull<MovieShowtimesPayload>(`movies/${slug}/showtimes?date=${date}`, FRESH);
  const date = pktDate();
  const [todays, dates] = await Promise.all([
    load(date),
    serverGetOrNull<DayInfo[]>(`days?movie=${slug}`, FRESH),
  ]);
  const tomorrows =
    todays && !remaining(todays.data.cinemas, nowMs()).length ? await load(addDays(date, 1)) : null;
  const days = [todays, tomorrows].filter((d): d is Envelope<MovieShowtimesPayload> => d !== null);
  const renderedAt = nowMs();
  return {
    renderedAt,
    days: days.map((d) => ({
      ...d,
      data: { ...d.data, cinemas: remaining(d.data.cinemas, renderedAt) },
    })),
    dates: Array.isArray(dates?.data) ? dates.data.map((d) => d.date) : null,
  };
}

/** A synopsis longer than this gets "More" (about three lines on a phone). */
const SYNOPSIS_FOLD = 160;

/** The header's line icons. */
const ICON = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export default async function MoviePage({ params }: PageProps<"/[locale]/movies/[slug]">) {
  const { slug, ...rest } = await params;
  const movie = await loadMovie(slug);
  const locale = localeOf(rest);
  const msg = messagesOf(locale);
  const t = pagesOf(locale).movie;
  const initial = await loadShowtimes(movie.slug);
  const today = pktDate();
  // The movie's details may be a few minutes old: real showtimes always win over announced dates.
  const scheduled = initial.dates?.length || initial.days.some((d) => d.data.cinemas.length > 0);
  const announced = scheduled ? [] : stillAhead(movie.announced, today);
  const languages = movie.languages.filter((l) => l !== "other").map((l) => msg.languages[l] ?? l);
  const pills = [
    runtimeLabel(movie.runtimeMin, msg),
    movie.year ? String(movie.year) : null,
    ...shownGenres(movie.genres)
      .slice(0, 3)
      .map((g) => label("genre", g, msg)),
    ...languages,
  ].filter((f): f is string => f !== null);
  const certificate = certification(movie.rating.certification);
  // The title word by word (CSS staggers them; spaces stay text, so it reads as one line).
  const words = movie.title.split(/(\s+)/).filter(Boolean);

  const showsBackdrop = hasDetailBackdrop(movie.backdrop);

  return (
    <main id={MAIN_ID} tabIndex={-1} className="flex w-full flex-col pb-8">
      <JsonLdScript data={movieJsonLd(movie)} />
      {/* The cinematic header (design.md §0.6 M20): up behind the floating nav; the picture
          fills its top (DetailBackdrop: the backdrop when wide enough, else the blurred poster). */}
      <section aria-labelledby="movie-title" className="detail-hero" data-movie={movie.slug}>
        <div className="detail-art" aria-hidden="true">
          <DetailBackdrop
            backdrop={movie.backdrop}
            poster={movie.poster ?? undefined}
            posterSizes={HERO_POSTER_SIZES}
          />
        </div>
        <div className="detail-top">
          <BackLink />
        </div>
        <div className="detail-inner">
          <div className="detail-poster">
            {/* Shares its name with the grid card's poster: the move between them flies. */}
            <ViewTransition
              name={posterTransitionName(movie.slug)}
              share="poster-flight"
              default="none"
            >
              <Poster
                poster={movie.poster}
                title={movie.title}
                set="hero"
                sizes={HERO_POSTER_SIZES}
                priority={!showsBackdrop}
                eager
              />
            </ViewTransition>
          </div>
          <div className="detail-copy">
            <div className="detail-head">
              <h1 id="movie-title" className="detail-title">
                {/* <bdi>: the words are boxes of their own, and an Urdu page would set them
                    out from the right. */}
                <bdi>
                  {words.map((w, i) =>
                    /^\s+$/.test(w) ? (
                      w
                    ) : (
                      <span key={i} className="detail-word">
                        {w}
                      </span>
                    ),
                  )}
                </bdi>
              </h1>
              {movie.originalTitle && movie.originalTitle !== movie.title ? (
                <p className="detail-original" lang="und" dir="auto">
                  {movie.originalTitle}
                </p>
              ) : null}
            </div>
            {certificate || pills.length > 0 ? (
              <ul className="detail-pills" aria-label={msg.details}>
                {certificate ? (
                  <li className="detail-pill-cert">
                    <span className="sr-only">{fill(msg.rated, { certificate })}</span>
                    <span aria-hidden="true">{certificate}</span>
                  </li>
                ) : null}
                {pills.map((p, i) => (
                  <li key={`${i}-${p}`}>{p}</li>
                ))}
              </ul>
            ) : null}
            {movie.synopsis ? (
              <div className="detail-synopsis">
                {t.synopsisNote ? <p className="synopsis-note">{t.synopsisNote}</p> : null}
                <p
                  dir={locale === "ur" ? "auto" : undefined}
                  lang={locale === "ur" ? "en" : undefined}
                >
                  {movie.synopsis}
                </p>
                {movie.synopsis.length > SYNOPSIS_FOLD ? (
                  // CSS unclamps the text above while this is open (no script needed).
                  <details>
                    <summary>
                      <span className="synopsis-more">{t.more}</span>
                      <span className="synopsis-less">{t.less}</span>
                    </summary>
                  </details>
                ) : null}
              </div>
            ) : null}
            <div className="detail-actions">
              <a href="#showtimes" className="detail-btn detail-btn-light">
                <svg {...ICON}>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                {announced.length > 0 ? msg.soon.dates : msg.showtimes}
              </a>
              {movie.trailerUrl ? (
                <a
                  href={movie.trailerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="detail-btn detail-btn-glass"
                >
                  <span className="detail-play" aria-hidden="true">
                    <svg viewBox="0 0 10 12" width="10" height="10">
                      <path d="M0 0l10 6-10 6z" fill="currentColor" />
                    </svg>
                  </span>
                  {t.trailer}
                  <span className="sr-only"> {t.newTab}</span>
                </a>
              ) : null}
              <ShareButton title={movie.title} />
            </div>
          </div>
        </div>
      </section>

      <div className="detail-body mx-auto flex w-full max-w-(--container-max) flex-col gap-12 px-(--page-x)">
        {announced.length > 0 ? (
          <AnnouncedDates dates={announced} today={today} msg={msg} />
        ) : (
          <MovieShowtimes slug={movie.slug} title={movie.title} initial={initial} />
        )}
      </div>
    </main>
  );
}
