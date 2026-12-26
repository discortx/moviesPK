// The shape of the answers from our API (see api/src/format.ts).

export interface Image {
  key: string;
  width: number;
  height: number;
}

export interface Cinema {
  id: string;
  chain: string;
  name: string;
  city: string;
  address: string;
  phone?: string;
  websiteUrl: string;
  lastScrapedAt?: string;
  location: { lat: number; lng: number };
}

export interface Movie {
  id: string;
  slug: string;
  title: string;
  year?: number;
  synopsis?: string;
  genres: string[];
  languages: string[];
  runtimeMin?: number;
  rating: { certification?: string };
  poster: Image | null;
  backdrop?: Image;
  trailerUrl?: string;
}

/** A movie in the list of one day, with what we know from that day's shows. */
export interface MovieListItem extends Movie {
  formats: string[];
  cinemaIds: string[];
  nextStartsAt: string;
}

export interface Showtime {
  id: string;
  startsAt: string;
  hall?: string;
  format: string;
  language: string;
  bookingUrl?: string;
}

/** A date that still has shows. */
export interface Day {
  date: string;
  movies: number;
  cinemas: number;
}

export interface MovieShowtimes {
  cinemas: { cinema: Cinema; showtimes: Showtime[] }[];
}

export interface CinemaShowtimes {
  movies: { movie: Movie; showtimes: Showtime[] }[];
}

export interface SearchResults {
  movies: Movie[];
  cinemas: Cinema[];
}

export interface CinemaStatus {
  id: string;
  name: string;
  status: string;
  lastSuccessAt?: string;
}
