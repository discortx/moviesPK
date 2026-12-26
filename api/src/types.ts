import type { ObjectId } from "mongodb";

// The shape of the documents that the scraper saves in MongoDB.

export interface CinemaDoc {
  _id: string;
  chain: string;
  name: string;
  city: string;
  address: string;
  phone?: string;
  location: { type: "Point"; coordinates: [number, number] }; // [longitude, latitude]
  websiteUrl: string;
  bookingUrlTemplate?: string;
  facilities?: string[];
  enabled: boolean;
  seatsEnabled?: boolean;
  lastScrapedAt?: Date;
  health?: { status?: string; lastSuccessAt?: Date; lastRunAt?: Date };
}

export interface MovieDoc {
  _id: ObjectId;
  slug: string;
  title: string;
  originalTitle?: string;
  tmdbId?: number;
  year?: number;
  synopsis?: string;
  genres?: string[];
  languages?: string[];
  runtimeMin?: number;
  rating?: { certification?: string; tmdbScore?: number };
  poster?: { key: string; width: number; height: number } | null;
  backdrop?: { key: string; width: number; height: number; phone?: true } | null;
  trailerUrl?: string;
  releaseDate?: string;
  matchStatus: string;
  nowShowing?: boolean;
}

export interface ShowtimeDoc {
  _id: string;
  cinemaId: string;
  movieId: ObjectId;
  startsAt: Date;
  endsAt?: Date;
  hall?: string;
  format: string;
  language: string;
  bookingUrl?: string;
  status: "active" | "cancelled";
  seats?: { status: string; available?: number; total?: number; asOf?: Date };
  cinema: { name: string; city: string };
  movie: {
    title: string;
    slug: string;
    genres?: string[];
    runtimeMin?: number;
    posterKey?: string | null;
  };
}

export interface ScrapeRunDoc {
  cinemaId: string;
  job: string;
  status: string;
  startedAt: Date;
  finishedAt?: Date;
  errors?: { type?: string; message?: string }[];
}
