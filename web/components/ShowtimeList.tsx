import { formatTime } from "@/lib/dates";
import { languageName } from "@/lib/movies";
import type { Showtime } from "@/lib/types";

/** The times of one movie at one cinema. A time opens the cinema's own booking page. */
export function ShowtimeList({ showtimes }: { showtimes: Showtime[] }) {
  return (
    <ul className="showtimes">
      {showtimes.map((show) => {
        const details = [show.format, languageName(show.language), show.hall].filter(Boolean);
        const text = (
          <>
            <strong>{formatTime(show.startsAt)}</strong>
            <span>{details.join(" · ")}</span>
          </>
        );
        return (
          <li key={show.id}>
            {show.bookingUrl ? (
              <a href={show.bookingUrl} target="_blank" rel="noopener noreferrer">
                {text}
              </a>
            ) : (
              <div>{text}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
