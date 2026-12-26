import type { Metadata } from "next";
import Link from "next/link";
import { ChainLogo } from "@/components/ChainLogo";
import { DateLinks } from "@/components/DateLinks";
import { Poster } from "@/components/Poster";
import { ShowtimeList } from "@/components/ShowtimeList";
import { getData, makeQuery, type PageQuery, readQuery } from "@/lib/api";
import { chooseDate, formatDateTime, isOld } from "@/lib/dates";
import type { Cinema, CinemaShowtimes, Day } from "@/lib/types";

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
        {movies.map(({ movie, showtimes }) => (
          <article key={movie.id} className="show-group with-poster">
            <Poster poster={movie.poster} title={movie.title} />
            <div>
              <h3>
                <Link href={`/movies/${movie.slug}${makeQuery({ city: cinema.city, date })}`}>
                  {movie.title}
                </Link>
              </h3>
              <ShowtimeList showtimes={showtimes} />
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

function CinemaHeader({ cinema }: { cinema: Cinema }) {
  const destination = encodeURIComponent(`${cinema.name}, ${cinema.address}`);
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
  return (
    <div className="cinema-header">
      <ChainLogo chain={cinema.chain} />
      <h1>{cinema.name}</h1>
      <p>{cinema.address}</p>
      <p className="cinema-links">
        <a href={directions} target="_blank" rel="noopener noreferrer">
          Directions
        </a>
        <a href={cinema.websiteUrl} target="_blank" rel="noopener noreferrer">
          Website
        </a>
        {cinema.phone && <a href={`tel:${cinema.phone.replace(/[^+\d]/g, "")}`}>{cinema.phone}</a>}
      </p>
    </div>
  );
}
