/**
 * API response types (plan §9.1). They mirror the API's schemas
 * (`api/src/schemas/contract.ts` and `responses.ts`); the API's contract tests keep those
 * in step with `shared/schemas`.
 */

import type { BackdropRef, PosterRef } from "./images";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface City {
  slug: string;
  name: string;
  center: LatLng;
  defaultRadiusKm: number;
}

export type HealthStatus = "ok" | "partial" | "failed" | "blocked" | "drift" | "unknown";

export interface Cinema {
  id: string;
  chain: string;
  name: string;
  city: string;
  address: string;
  phone?: string;
  /** Who may enter, for a cinema not open to the public ("Members and their guests only"). */
  accessNote?: string;
  websiteUrl: string;
  bookingUrlTemplate?: string;
  facilities: string[];
  seatsEnabled: boolean;
  lastScrapedAt?: string;
  health: { status: HealthStatus; lastSuccessAt?: string; lastRunAt?: string };
  location: LatLng;
  distanceKm?: number;
}

export interface Movie {
  id: string;
  tmdbId?: number;
  slug: string;
  title: string;
  originalTitle?: string;
  year?: number;
  synopsis?: string;
  genres: string[];
  runtimeMin?: number;
  languages: string[];
  rating: { certification?: string; tmdbScore?: number };
  poster: PosterRef | null;
  /** The wide TMDB still for the hero; absent when the movie has none. */
  backdrop?: BackdropRef;
  trailerUrl?: string;
  releaseDate?: string;
  matchStatus: "matched" | "provisional" | "unmatched";
  nowShowing: boolean;
}

export type SeatStatusValue = "available" | "filling" | "sold_out" | "unknown";

export interface Showtime {
  id: string;
  cinemaId: string;
  movieId: string;
  startsAt: string;
  endsAt?: string;
  hall?: string;
  format: string;
  language: string;
  seats: { status: SeatStatusValue; available?: number; total?: number; asOf?: string };
  bookingUrl?: string;
  status: "active" | "cancelled";
  cinema: { name: string; city: string };
  movie: {
    title: string;
    slug: string;
    posterKey: string | null;
    genres: string[];
    runtimeMin?: number;
  };
}

export interface Meta {
  generatedAt: string;
  dataAsOf?: string;
}

export interface Envelope<T> {
  data: T;
  meta: Meta;
}

export type MovieListItem = Movie & {
  formats: string[];
  cinemaIds: string[];
  /** The earliest show in the list's scope and day (absent from an older API). */
  nextStartsAt?: string;
};

/** `/api/v1/days`: a PKT date with shows still to come in the asked scope. */
export interface DayInfo {
  date: string;
  movies: number;
  cinemas: number;
}
