import type { Metadata } from "next";
import { CinemaList } from "@/components/CinemaList";
import { LinkRow } from "@/components/LinkRow";
import { getData, makeQuery, type PageQuery, readQuery } from "@/lib/api";
import { CITIES, findCity } from "@/lib/cities";
import { chooseDate, formatDay } from "@/lib/dates";
import { countMoviesByCinema } from "@/lib/movies";
import type { Cinema, Day, MovieListItem } from "@/lib/types";

export const metadata: Metadata = {
  title: "Cinemas in Pakistan",
  alternates: { canonical: "/cinemas" },
};

export default async function CinemasPage({ searchParams }: { searchParams: PageQuery }) {
  const city = findCity(await readQuery(searchParams, "city"))?.slug;
  const cinemas = await getData<Cinema[]>(`/cinemas${makeQuery({ city })}`);
  const days = await getData<Day[]>(`/days${makeQuery({ city })}`);
  const date = chooseDate(days, undefined);
  const movies = await getData<MovieListItem[]>(`/movies${makeQuery({ city, date })}`);
  const cityChoices = [
    { text: "All cities", href: "/cinemas", selected: !city },
    ...CITIES.map(({ slug, name }) => ({
      text: name,
      href: `/cinemas?city=${slug}`,
      selected: slug === city,
    })),
  ];

  return (
    <>
      <h1>Cinemas</h1>
      <LinkRow label="Choose a city" choices={cityChoices} />
      <p className="note">
        Each ticket shows how many movies play {formatDay(date).toLowerCase()}.
      </p>
      <CinemaList cinemas={cinemas} movieCounts={countMoviesByCinema(movies)} />
    </>
  );
}
