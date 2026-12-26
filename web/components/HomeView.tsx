import Link from "next/link";
import { getData, makeQuery } from "@/lib/api";
import { CITIES, findCity } from "@/lib/cities";
import { chooseDate, dateInPakistan, formatDay, formatTime } from "@/lib/dates";
import { backdropUrl, posterUrl } from "@/lib/images";
import { countCinemas, findNextShow, formatRuntime, genreName, pickHeroMovies } from "@/lib/movies";
import type { Cinema, Day, MovieListItem, MovieShowtimes } from "@/lib/types";
import { CinemaCard } from "./CinemaCard";
import { HeroSlider, type Slide } from "./HeroSlider";
import { LinkRow } from "./LinkRow";
import { MovieCard } from "./MovieCard";

const MOVIES_SHOWN = 12;
const CINEMAS_SHOWN = 4;

/** The home page and the city pages. They look the same; a city page shows only its own city. */
export async function HomeView({ city }: { city?: string }) {
  const [days, cinemas] = await Promise.all([
    getData<Day[]>(`/days${makeQuery({ city })}`),
    getData<Cinema[]>(`/cinemas${makeQuery({ city })}`),
  ]);
  const date = chooseDate(days, dateInPakistan());
  const query = makeQuery({ city, date });
  const movies = await getData<MovieListItem[]>(`/movies${query}`);
  const slides = await Promise.all(pickHeroMovies(movies).map((movie) => makeSlide(movie, query)));

  const cityName = findCity(city)?.name;
  const cityChoices = [
    { text: "All cities", href: "/", selected: !city },
    ...CITIES.map(({ slug, name }) => ({ text: name, href: `/${slug}`, selected: slug === city })),
  ];

  return (
    <>
      <h1>{cityName ? `Movies in ${cityName}` : "Movies in Pakistan"}</h1>
      <LinkRow label="Choose a city" choices={cityChoices} />
      <HeroSlider slides={slides} />

      <section>
        <div className="section-title">
          <h2>{formatDay(date)}</h2>
          <Link href={`/movies${query}`}>See all movies</Link>
        </div>
        {movies.length === 0 && <p>No showtimes yet. Please check again later.</p>}
        <ul className="movie-grid">
          {movies.slice(0, MOVIES_SHOWN).map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              query={query}
              cinemaCount={movie.cinemaIds.length}
            />
          ))}
        </ul>
      </section>

      <section>
        <div className="section-title">
          <h2>Cinemas</h2>
          <Link href={`/cinemas${makeQuery({ city })}`}>See all cinemas</Link>
        </div>
        <ul className="cinema-grid">
          {cinemas.slice(0, CINEMAS_SHOWN).map((cinema) => (
            <CinemaCard key={cinema.id} cinema={cinema} />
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
    wideImage: movie.backdrop ? backdropUrl(movie.backdrop.key, 1280) : null,
    phoneImage: movie.poster ? posterUrl(movie.poster.key, 780) : null,
    nextShow: next
      ? {
          time: formatTime(next.show.startsAt),
          cinema: next.cinema.name,
          details: `${findCity(next.cinema.city)?.name} · ${next.show.format}`,
        }
      : null,
  };
}
