import { makeQuery } from "@/lib/api";
import { formatDay } from "@/lib/dates";
import type { Day } from "@/lib/types";
import { LinkRow } from "./LinkRow";

interface Props {
  days: Day[];
  selected: string;
  /** The page to open, for example "/movies". */
  path: string;
  /** Other values to keep in the address, for example { city: "lahore" }. */
  query?: Record<string, string | undefined>;
}

/** One link for each day that has shows. */
export function DateLinks({ days, selected, path, query }: Props) {
  const choices = days.map(({ date }) => ({
    text: formatDay(date),
    href: path + makeQuery({ ...query, date }),
    selected: date === selected,
  }));
  return <LinkRow label="Choose a day" choices={choices} />;
}
