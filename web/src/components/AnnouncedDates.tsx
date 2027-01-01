import { chainName, releaseDay } from "../features/soon/soon";
import { formatPktDay } from "../lib/time";
import type { AnnouncedDate } from "../lib/types";
import type { Messages } from "../messages/en";
import { fill } from "../messages/format";

/**
 * In place of the showtimes of a movie that has none yet (design.md M34): the earliest date a
 * cinema chain has announced, what happens next, and every chain with its own date.
 */
export function AnnouncedDates({
  dates,
  today,
  msg,
}: {
  /** Earliest first; at least one. */
  dates: readonly AnnouncedDate[];
  today: string;
  msg: Messages;
}) {
  return (
    <section id="showtimes" aria-labelledby="announced-title" className="announced">
      <h2 id="announced-title" className="section-title">
        {fill(msg.soon.from, { day: releaseDay(dates[0]!.date, today, msg) })}
      </h2>
      <p>{msg.soon.none}</p>
      <h3>{msg.soon.announced}</h3>
      <ul>
        {dates.map((d) => (
          <li key={d.chain}>
            <bdi>{chainName(d.chain)}</bdi>
            <time dateTime={d.date}>{formatPktDay(d.date, msg)}</time>
          </li>
        ))}
      </ul>
    </section>
  );
}
