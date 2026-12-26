import type { MovieListItem, MovieShowtimes, Showtime } from "./types";

const LANGUAGES: Record<string, string> = {
  ur: "Urdu",
  en: "English",
  pa: "Punjabi",
  hi: "Hindi",
  ps: "Pashto",
  sd: "Sindhi",
};

/** "ur" becomes "Urdu". The scraper saves "other" when it does not know: that gives undefined. */
export function languageName(code: string): string | undefined {
  return LANGUAGES[code];
}

/** "science-fiction" becomes "Science fiction". */
export function genreName(genre: string): string {
  const text = genre.replaceAll("-", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 130 becomes "2h 10m". */
export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/** "1 cinema" or "3 cinemas" */
export function countCinemas(count: number): string {
  return count === 1 ? "1 cinema" : `${count} cinemas`;
}

/** Most cinemas first. When two are equal, the one that starts sooner, then A to Z. */
function comparePopular(a: MovieListItem, b: MovieListItem): number {
  return (
    b.cinemaIds.length - a.cinemaIds.length ||
    a.nextStartsAt.localeCompare(b.nextStartsAt) ||
    a.title.localeCompare(b.title)
  );
}

/** Up to 4 movies for the hero slider. After the first, only movies with a sharp wide picture. */
export function pickHeroMovies(movies: MovieListItem[]): MovieListItem[] {
  const [first, ...rest] = [...movies].sort(comparePopular);
  if (!first) return [];
  const sharp = rest.filter((movie) => movie.backdrop && movie.backdrop.width >= 1600);
  return [first, ...sharp.slice(0, 3)];
}

/** The earliest show of a movie, and the cinema where it plays. */
export function findNextShow({ cinemas }: MovieShowtimes) {
  const shows = cinemas.flatMap(({ cinema, showtimes }) =>
    showtimes.map((show) => ({ cinema, show })),
  );
  shows.sort((a, b) => a.show.startsAt.localeCompare(b.show.startsAt));
  return shows[0];
}

/** Puts shows with the same format and language together. */
export function groupShows(showtimes: Showtime[]) {
  const groups: { format: string; language: string; shows: Showtime[] }[] = [];
  for (const show of showtimes) {
    const group = groups.find(
      (item) => item.format === show.format && item.language === show.language,
    );
    if (group) group.shows.push(show);
    else groups.push({ format: show.format, language: show.language, shows: [show] });
  }
  return groups;
}

/** How many of these movies each cinema shows, by cinema id. */
export function countMoviesByCinema(movies: MovieListItem[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const cinemaId of movies.flatMap((movie) => movie.cinemaIds)) {
    counts[cinemaId] = (counts[cinemaId] ?? 0) + 1;
  }
  return counts;
}

export interface MovieFilters {
  genre?: string;
  lang?: string;
  format?: string;
  sort?: string;
}

/** The movies that match the choices in the filter form, in the chosen order. */
export function filterMovies(movies: MovieListItem[], filters: MovieFilters): MovieListItem[] {
  const { genre, lang, format, sort } = filters;
  const matching = movies.filter(
    (movie) =>
      (!genre || movie.genres.includes(genre)) &&
      (!lang || movie.languages.includes(lang)) &&
      (!format || movie.formats.includes(format)),
  );
  if (sort === "title") return matching.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "time") {
    return matching.sort((a, b) => a.nextStartsAt.localeCompare(b.nextStartsAt));
  }
  return matching.sort(comparePopular);
}
