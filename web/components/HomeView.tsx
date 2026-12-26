import Link from "next/link";
import { getData, makeQuery } from "@/lib/api";
import { CITIES, findCity } from "@/lib/cities";
import { chooseDate, dateInPakistan, formatDay, formatTime } from "@/lib/dates";
import { bestBackdropUrl, posterUrl } from "@/lib/images";
import {
  countCinemas,
  countMoviesByCinema,
  filterMovies,
  findNextShow,
  formatRuntime,
  genreName,
  pickHeroMovies,
} from "@/lib/movies";
import type { Cinema, Day, MovieListItem, MovieShowtimes } from "@/lib/types";
import { CinemaCard } from "./CinemaCard";
import { HeroSlider, type Slide } from "./HeroSlider";
import { LinkRow } from "./LinkRow";
import { MovieRow } from "./MovieRow";

const CINEMAS_SHOWN = 6;

/** The home page and the city pages. They look the same; a city page shows only its own city. */
export async function HomeView({ city }: { city?: string }) {
  const [days, cinemas] = await Promise.all([
    getData<Day[]>(`/days${makeQuery({ city })}`),
    getData<Cinema[]>(`/cinemas${makeQuery({ city })}`),
  ]);
  const date = chooseDate(days, dateInPakistan());
  const query = makeQuery({ city, date });
  const allMovies = await getData<MovieListItem[]>(`/movies${query}`);
  const movies = filterMovies(allMovies, {}); // no filters: only puts the popular ones first
  const slides = await Promise.all(pickHeroMovies(movies).map((movie) => makeSlide(movie, query)));
  const movieCounts = countMoviesByCinema(movies);

  const cityChoices = [
    { text: "All cities", href: "/", selected: !city },
    ...CITIES.map(({ slug, name }) => ({ text: name, href: `/${slug}`, selected: slug === city })),
  ];

  return (
    <>
      <HeroSlider slides={slides} />
      <div className="tagline">
        <h1>
          All of {findCity(city)?.name ?? "Pakistan"}&apos;s <em>showtimes</em>, in one place
        </h1>
        <LinkRow label="Choose a city" choices={cityChoices} />
      </div>

      {movies.length === 0 && <p>No showtimes yet. Please check again later.</p>}
      <MovieRow
        title={`Now showing ${formatDay(date).toLowerCase()}`}
        movies={movies.slice(0, 12)}
        allHref={`/movies${query}`}
        query={query}
      />
      <MovieRow
        title="In Urdu"
        movies={filterMovies(movies, { lang: "ur" }).slice(0, 6)}
        allHref={`/movies${makeQuery({ city, date, lang: "ur" })}`}
        query={query}
      />
      <MovieRow
        title="Horror nights"
        movies={filterMovies(movies, { genre: "horror" }).slice(0, 6)}
        allHref={`/movies${makeQuery({ city, date, genre: "horror" })}`}
        query={query}
      />

      <section>
        <div className="section-title">
          <h2>Cinemas</h2>
          <Link href={`/cinemas${makeQuery({ city })}`} className="button light">
            See all <span aria-hidden="true">→</span>
          </Link>
        </div>
        <ul className="cinema-grid">
          {cinemas.slice(0, CINEMAS_SHOWN).map((cinema) => (
            <CinemaCard key={cinema.id} cinema={cinema} movieCount={movieCounts[cinema.id] ?? 0} />
          ))}
        </ul>
      </section>
    </>
  );
}

/** Collects what the hero slider shows about one movie. */
async function makeSlide(movie: MovieListItem, query: string): Promise<Slide> {
  const showtimes = await getData<MovieShowtimes>(`/movies/${movie.slug}/showtimes${query}`);
  const next = findNextShow(showtimes);

  const facts = movie.genres.slice(0, 2).map(genreName);
  if (movie.rating.certification) facts.unshift(movie.rating.certification);
  if (movie.runtimeMin) facts.push(formatRuntime(movie.runtimeMin));
  facts.push(countCinemas(movie.cinemaIds.length));

  return {
    title: movie.title,
    href: `/movies/${movie.slug}${query}`,
    facts,
    wideImage: movie.backdrop ? bestBackdropUrl(movie.backdrop) : null,
    phoneImage: movie.poster ? posterUrl(movie.poster.key, 780) : null,
    nextShow: next
      ? {
          time: formatTime(next.show.startsAt),
          cinema: next.cinema.name,
          details: [findCity(next.cinema.city)?.name ?? "", next.show.format],
        }
      : null,
  };
}
