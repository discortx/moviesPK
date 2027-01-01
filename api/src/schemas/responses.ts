import { z } from "zod";
import { CinemaResponse, Meta, Movie, Showtime, UtcDateTime, IsoDate, Slug } from "./contract.js";
import { HEALTH_STATUSES, JOBS, RUN_STATUSES } from "./vocab.js";

/**
 * Response bodies of the P3-01 endpoints (plan §9.1), built from the shared entity schemas.
 * The routes' tests validate every response against these; the web client (P3-03) imports
 * them as its types.
 */

export const envelope = <T extends z.ZodType>(data: T) => z.strictObject({ data, meta: Meta });

export const NearbyResponse = envelope(
  z.array(CinemaResponse.required({ distanceKm: true })).max(50),
);

export const CinemaDetailResponse = envelope(CinemaResponse);

export const CinemaShowtimesResponse = envelope(
  z.strictObject({
    cinema: CinemaResponse,
    date: IsoDate,
    movies: z.array(z.strictObject({ movie: Movie, showtimes: z.array(Showtime) })),
  }),
);

/** The dates chains have announced for a movie without showtimes, earliest first. */
const AnnouncedDates = z.array(z.strictObject({ chain: z.string(), date: IsoDate })).min(1);

/** `announced`: only while the movie has no showtimes and a date is still to come. */
export const MovieDetailResponse = envelope(Movie.extend({ announced: AnnouncedDates.optional() }));

export const ComingSoonResponse = envelope(
  z.array(Movie.extend({ date: IsoDate, announced: AnnouncedDates })).max(200),
);

export const SearchResponse = envelope(
  z.strictObject({
    query: z.string().min(2).max(40),
    movies: z.array(Movie).max(10),
    cinemas: z.array(CinemaResponse).max(10),
  }),
);

/** One run on `/status`: type and summary only, never raw error text (plan P3-01). */
export const StatusRun = z.strictObject({
  job: z.enum(JOBS),
  listed: z.number().int().nonnegative().optional(),
  status: z.enum(RUN_STATUSES),
  startedAt: UtcDateTime,
  finishedAt: UtcDateTime.optional(),
  errors: z
    .array(z.strictObject({ type: z.string().max(60), summary: z.string().max(120) }))
    .max(3),
});

export const StatusResponse = envelope(
  z.array(
    z.strictObject({
      id: Slug,
      name: z.string(),
      city: Slug,
      status: z.enum(HEALTH_STATUSES),
      lastSuccessAt: UtcDateTime.optional(),
      lastScrapedAt: UtcDateTime.optional(),
      runs: z.array(StatusRun).max(7),
    }),
  ),
);
