import type { Metadata } from "next";
import Link from "next/link";
import { ChainLogo } from "@/components/ChainLogo";
import { Chips } from "@/components/Chips";
import { DateLinks } from "@/components/DateLinks";
import { LinkRow } from "@/components/LinkRow";
import { Poster } from "@/components/Poster";
import { ShowtimeList } from "@/components/ShowtimeList";
import { getData, makeQuery, type PageQuery, readQuery } from "@/lib/api";
import { CITIES, findCity } from "@/lib/cities";
import { chooseDate } from "@/lib/dates";
import { bestBackdropUrl } from "@/lib/images";
import { formatRuntime, genreName, languageName } from "@/lib/movies";
import type { Day, Movie, MovieShowtimes } from "@/lib/types";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: PageQuery;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const movie = await getData<Movie>(`/movies/${encodeURIComponent(slug)}`);
  return {
    title: `${movie.title} Showtimes`,
    description: `${movie.title} showtimes at cinemas in Pakistan.`,
    alternates: { canonical: `/movies/${slug}` },
  };
}

export default async function MoviePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const city = findCity(await readQuery(searchParams, "city"))?.slug;

  const movie = await getData<Movie>(`/movies/${encodeURIComponent(slug)}`);
  const days = await getData<Day[]>(`/days${makeQuery({ city, movie: slug })}`);
  const date = chooseDate(days, await readQuery(searchParams, "date"));
  const { cinemas } = await getData<MovieShowtimes>(
    `/movies/${slug}/showtimes${makeQuery({ city, date })}`,
  );

  const path = `/movies/${slug}`;
  const cityChoices = [
    { text: "All cities", href: path + makeQuery({ date }), selected: !city },
    ...CITIES.map((item) => ({
      text: item.name,
      href: path + makeQuery({ city: item.slug, date }),
      selected: item.slug === city,
    })),
  ];

  return (
    <>
      <MovieHeader movie={movie} />
      <section id="showtimes">
        <h2>Showtimes in {findCity(city)?.name ?? "all cities"}</h2>
        <LinkRow label="Choose a city" choices={cityChoices} />
        <DateLinks days={days} selected={date} path={path} query={{ city }} />
        {cinemas.length === 0 && <p>No showtimes here. Try another city.</p>}
        {cinemas.map(({ cinema, showtimes }) => (
          <article key={cinema.id} className="ticket show-ticket">
            <div className="ticket-dark">
              <ChainLogo chain={cinema.chain} />
              <h3>
                <Link href={`/cinemas/${cinema.id}${makeQuery({ date })}`}>{cinema.name}</Link>
              </h3>
              <p>{findCity(cinema.city)?.name}</p>
            </div>
            <div className="ticket-light">
              <ShowtimeList showtimes={showtimes} />
            </div>
          </article>
        ))}
        <p className="note">
          Times can change. Check the cinema&apos;s booking page before you go.
        </p>
      </section>
    </>
  );
}

function MovieHeader({ movie }: { movie: Movie }) {
  const backdrop = movie.backdrop && bestBackdropUrl(movie.backdrop);
  const facts = [
    movie.rating.certification,
    movie.runtimeMin ? formatRuntime(movie.runtimeMin) : undefined,
    movie.year,
    ...movie.genres.map(genreName),
    ...movie.languages.map(languageName),
  ];

  return (
    <>
      {backdrop && <img className="backdrop" src={backdrop} alt="" width={1920} height={1080} />}
      <div className={backdrop ? "movie-header over-backdrop" : "movie-header"}>
        <Poster poster={movie.poster} title={movie.title} />
        <h1>{movie.title}</h1>
        <div className="movie-facts">
          <Chips items={facts} />
          {movie.synopsis && <p>{movie.synopsis}</p>}
          <p className="buttons">
            <a href="#showtimes" className="button">
              Showtimes
            </a>
            {movie.trailerUrl && (
              <a
                href={movie.trailerUrl}
                className="button light"
                target="_blank"
                rel="noopener noreferrer"
              >
                Watch trailer
              </a>
            )}
          </p>
        </div>
      </div>
    </>
  );
}
