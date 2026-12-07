import { BOOKING_NOTE } from "../lib/booking";

/** The reminder above every list of showtimes (ui.md §4.2). */
export function BookingNote() {
  return <p className="text-sm text-muted">{BOOKING_NOTE}</p>;
}
