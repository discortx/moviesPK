import type { Metadata } from "next";
import Link from "next/link";
import { DateLinks } from "@/components/DateLinks";
import { LinkRow } from "@/components/LinkRow";
import { Poster } from "@/components/Poster";
import { ShowtimeList } from "@/components/ShowtimeList";
import { getData, makeQuery, type PageQuery, readQuery } from "@/lib/api";
import { CITIES, findCity } from "@/lib/cities";
import { chooseDate } from "@/lib/dates";
import { backdropUrl } from "@/lib/images";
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
        <h2>Showtimes</h2>
        <LinkRow label="Choose a city" choices={cityChoices} />
        <DateLinks days={days} selected={date} path={path} query={{ city }} />
        {cinemas.length === 0 && <p>No showtimes here. Try another city.</p>}
        {cinemas.map(({ cinema, showtimes }) => (
          <article key={cinema.id} className="show-group">
            <h3>
              <Link href={`/cinemas/${cinema.id}${makeQuery({ date })}`}>{cinema.name}</Link>
            </h3>
            <p>{findCity(cinema.city)?.name}</p>
            <ShowtimeList showtimes={showtimes} />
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
  const backdrop = movie.backdrop && backdropUrl(movie.backdrop.key, 1280);
  const facts = [
    movie.rating.certification,
    movie.year,
    movie.runtimeMin && formatRuntime(movie.runtimeMin),
    ...movie.genres.map(genreName),
    ...movie.languages.map(languageName),
  ].filter(Boolean);

  return (
    <>
      {backdrop && <img className="backdrop" src={backdrop} alt="" width={1280} height={720} />}
      <div className="movie-header">
        <Poster poster={movie.poster} title={movie.title} />
        <div>
          <h1>{movie.title}</h1>
          <p>{facts.join(" · ")}</p>
          {movie.synopsis && <p>{movie.synopsis}</p>}
          {movie.trailerUrl && (
            <a href={movie.trailerUrl} className="button" target="_blank" rel="noopener noreferrer">
              Watch trailer
            </a>
          )}
        </div>
      </div>
    </>
  );
}
