"use client";

import { useMessages } from "../features/locale/LocaleProvider";

/** The reminder above every list of showtimes (ui.md §4.2). */
export function BookingNote() {
  return <p className="notice">{useMessages().cinema.note}</p>;
}
