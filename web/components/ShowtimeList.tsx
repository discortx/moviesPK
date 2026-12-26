import { formatTime } from "@/lib/dates";
import { groupShows, languageName } from "@/lib/movies";
import type { Showtime } from "@/lib/types";
import { Chips } from "./Chips";

/** The times of one movie at one cinema, with one row for each format and language. */
export function ShowtimeList({ showtimes }: { showtimes: Showtime[] }) {
  return groupShows(showtimes).map(({ format, language, shows }) => (
    <div key={format + language} className="show-row">
      <Chips items={[format, languageName(language)]} />
      <ul className="showtimes">
        {shows.map((show) => (
          <li key={show.id}>
            <ShowtimeButton show={show} />
          </li>
        ))}
      </ul>
    </div>
  ));
}

/** A time that opens the cinema's own booking page, if the cinema has one. */
function ShowtimeButton({ show }: { show: Showtime }) {
  const text = (
    <>
      <strong>{formatTime(show.startsAt)}</strong>
      {show.hall && <span>{show.hall}</span>}
    </>
  );
  if (!show.bookingUrl) return <div>{text}</div>;
  return (
    <a href={show.bookingUrl} target="_blank" rel="noopener noreferrer">
      {text}
    </a>
  );
}
