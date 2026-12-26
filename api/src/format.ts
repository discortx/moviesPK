import type { Response } from "express";
import type { CinemaDoc, MovieDoc, ShowtimeDoc } from "./types.js";

// These functions choose which database fields visitors can see.
// Fields that are undefined are left out of the JSON automatically.

function seatsAreOn(): boolean {
  return process.env.MOVIESPK_SEATS_ENABLED === "true";
}

export function formatCinema(cinema: CinemaDoc) {
  // MongoDB stores [longitude, latitude]. We send named fields so nobody mixes them up.
  const [lng, lat] = cinema.location.coordinates;
  return {
    id: cinema._id,
    chain: cinema.chain,
    name: cinema.name,
    city: cinema.city,
    address: cinema.address,
    phone: cinema.phone,
    websiteUrl: cinema.websiteUrl,
    bookingUrlTemplate: cinema.bookingUrlTemplate,
    facilities: cinema.facilities ?? [],
    lastScrapedAt: cinema.lastScrapedAt,
    seatsEnabled: seatsAreOn() && Boolean(cinema.seatsEnabled),
    health: {
      status: cinema.health?.status ?? "unknown",
      lastSuccessAt: cinema.health?.lastSuccessAt,
      lastRunAt: cinema.health?.lastRunAt,
    },
    location: { lat, lng },
  };
}

export function formatMovie(movie: MovieDoc) {
  return {
    id: movie._id.toHexString(),
    tmdbId: movie.tmdbId,
    slug: movie.slug,
    title: movie.title,
    originalTitle: movie.originalTitle,
    year: movie.year,
    synopsis: movie.synopsis,
    runtimeMin: movie.runtimeMin,
    trailerUrl: movie.trailerUrl,
    releaseDate: movie.releaseDate,
    matchStatus: movie.matchStatus,
    genres: movie.genres ?? [],
    languages: movie.languages ?? [],
    rating: {
      certification: movie.rating?.certification,
      tmdbScore: movie.rating?.tmdbScore,
    },
    poster: movie.poster ?? null,
    backdrop: movie.backdrop ?? undefined,
    nowShowing: Boolean(movie.nowShowing),
  };
}

export function formatShowtime(show: ShowtimeDoc) {
  return {
    id: show._id,
    movieId: show.movieId.toHexString(),
    cinemaId: show.cinemaId,
    startsAt: show.startsAt,
    endsAt: show.endsAt,
    hall: show.hall,
    format: show.format,
    language: show.language,
    bookingUrl: show.bookingUrl,
    status: show.status,
    seats: (seatsAreOn() && show.seats) || { status: "unknown" },
    cinema: { name: show.cinema.name, city: show.cinema.city },
    movie: {
      title: show.movie.title,
      slug: show.movie.slug,
      genres: show.movie.genres ?? [],
      runtimeMin: show.movie.runtimeMin,
      posterKey: show.movie.posterKey ?? null,
    },
  };
}

/** The time of the newest successful scrape among these cinemas. */
export function newestScrape(cinemas: { lastScrapedAt?: Date }[]): Date | undefined {
  let newest: Date | undefined;
  for (const { lastScrapedAt } of cinemas) {
    if (lastScrapedAt && (!newest || lastScrapedAt > newest)) newest = lastScrapedAt;
  }
  return newest;
}

/**
 * Send a successful answer. Vercel keeps a copy for `cacheSeconds`, so many visitors
 * can be served with one database query. Errors never come through here, so they are not kept.
 */
export function sendData(res: Response, data: unknown, cacheSeconds: number, dataAsOf?: Date) {
  res.set("Cache-Control", "public, max-age=60");
  res.set("Vercel-CDN-Cache-Control", `max-age=${cacheSeconds}`);
  // Vercel needs this header to cache answers that are requested through the website.
  res.set("x-vercel-enable-rewrite-caching", "1");
  res.json({ data, meta: { generatedAt: new Date(), dataAsOf } });
}
