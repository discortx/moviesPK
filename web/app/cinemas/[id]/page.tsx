import type { Metadata } from "next";
import Link from "next/link";
import { ChainLogo } from "@/components/ChainLogo";
import { Chips } from "@/components/Chips";
import { DateLinks } from "@/components/DateLinks";
import { Poster } from "@/components/Poster";
import { ShowtimeList } from "@/components/ShowtimeList";
import { getData, makeQuery, type PageQuery, readQuery } from "@/lib/api";
import { chooseDate, formatDateTime, isOld } from "@/lib/dates";
import { backdropUrl } from "@/lib/images";
import { formatRuntime, genreName } from "@/lib/movies";
import type { Cinema, CinemaShowtimes, Day, Movie, Showtime } from "@/lib/types";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: PageQuery;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const cinema = await getData<Cinema>(`/cinemas/${encodeURIComponent(id)}`);
  return {
    title: `${cinema.name} Showtimes`,
    description: `Movie showtimes at ${cinema.name}, ${cinema.address}.`,
    alternates: { canonical: `/cinemas/${id}` },
  };
}

export default async function CinemaPage({ params, searchParams }: Props) {
  const { id } = await params;
  const cinema = await getData<Cinema>(`/cinemas/${encodeURIComponent(id)}`);
  const days = await getData<Day[]>(`/days${makeQuery({ cinema: id })}`);
  const date = chooseDate(days, await readQuery(searchParams, "date"));
  const { movies } = await getData<CinemaShowtimes>(
    `/cinemas/${id}/showtimes${makeQuery({ date })}`,
  );

  return (
    <>
      <CinemaHeader cinema={cinema} />
      <section id="showtimes">
        <h2>Showtimes</h2>
        {cinema.lastScrapedAt && isOld(cinema.lastScrapedAt) && (
          <p className="note">
            Last updated {formatDateTime(cinema.lastScrapedAt)}. These times may be old.
          </p>
        )}
        <DateLinks days={days} selected={date} path={`/cinemas/${id}`} />
        {movies.length === 0 && <p>No showtimes yet. Please check again later.</p>}
        <div className="programme">
          {movies.map(({ movie, showtimes }) => (
            <MovieAtCinema
              key={movie.id}
              movie={movie}
              showtimes={showtimes}
              query={makeQuery({ city: cinema.city, date })}
            />
          ))}
        </div>
      </section>
    </>
  );
}

function CinemaHeader({ cinema }: { cinema: Cinema }) {
  const destination = encodeURIComponent(`${cinema.name}, ${cinema.address}`);
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
  return (
    <div className="ticket cinema-header">
      <div className="ticket-dark">
        <ChainLogo chain={cinema.chain} />
        <h1>{cinema.name}</h1>
        <p>{cinema.address}</p>
      </div>
      <div className="ticket-light">
        <a href={directions} className="button" target="_blank" rel="noopener noreferrer">
          Directions
        </a>
        <a
          href={cinema.websiteUrl}
          className="button light"
          target="_blank"
          rel="noopener noreferrer"
        >
          Cinema website
        </a>
        {cinema.phone && (
          <a href={`tel:${cinema.phone.replace(/[^+\d]/g, "")}`} className="button light">
            {cinema.phone}
          </a>
        )}
      </div>
    </div>
  );
}

interface MovieAtCinemaProps {
  movie: Movie;
  showtimes: Showtime[];
  query: string;
}

function MovieAtCinema({ movie, showtimes, query }: MovieAtCinemaProps) {
  const backdrop = movie.backdrop && backdropUrl(movie.backdrop.key, 780);
  const genre = movie.genres[0];
  return (
    <article className="programme-card">
      {backdrop && <img className="programme-backdrop" src={backdrop} alt="" loading="lazy" />}
      <Poster poster={movie.poster} title={movie.title} />
      <div className="programme-title">
        <h3>
          <Link href={`/movies/${movie.slug}${query}`}>{movie.title}</Link>
        </h3>
        <Chips
          items={[
            movie.rating.certification,
            movie.runtimeMin ? formatRuntime(movie.runtimeMin) : undefined,
            genre && genreName(genre),
          ]}
        />
      </div>
      <div className="programme-times">
        <ShowtimeList showtimes={showtimes} />
      </div>
    </article>
  );
}
