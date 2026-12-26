import Link from "next/link";
import { makeQuery } from "@/lib/api";
import { formatWeekday } from "@/lib/dates";
import type { Day } from "@/lib/types";

interface Props {
  days: Day[];
  selected: string;
  /** The page to open, for example "/movies". */
  path: string;
  /** Other values to keep in the address, for example { city: "lahore" }. */
  query?: Record<string, string | undefined>;
}

/** One small calendar card for each day that has shows. */
export function DateLinks({ days, selected, path, query }: Props) {
  return (
    <nav className="link-row dates" aria-label="Choose a day">
      {days.map(({ date }) => (
        <Link
          key={date}
          href={path + makeQuery({ ...query, date })}
          aria-current={date === selected ? "true" : undefined}
          scroll={false}
        >
          {formatWeekday(date)}
          <strong>{Number(date.slice(8))}</strong>
        </Link>
      ))}
    </nav>
  );
}
