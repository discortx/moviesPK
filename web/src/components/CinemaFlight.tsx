import { ViewTransition, type ReactNode } from "react";

/**
 * A cinema's card as shared elements (design.md §0.6 M18). Wherever a cinema is a card that opens
 * its page (the home page's cinema cards, the tickets on /cinemas), the card is split into four
 * pieces that fly into the same four pieces of the cinema page's header, and back on Back:
 *
 * - `surface`: the card's fill and border; it grows to the header's, and is stretched as it does;
 * - `body`: the rest of the card's text (place, count, "View showtimes"), which cross-fades into
 *   the header's text (address, buttons) at its own size, clipped to the growing box, so no
 *   text is stretched;
 * - `logo` and `name`: the chain's logo and the cinema's name, which fly on top.
 *
 * Where a cinema is only a row (the cinema rows on a movie page, search results) just the name
 * flies. Names are `cinema-{part}-{id}`. A cinema is on a page once, so every card is named and
 * the browser pairs the one that was clicked with the header (the others have no partner and do
 * not move). globals.css, "Cinema flights", says how each piece is drawn.
 *
 * The logo and the name must each be one element that is a box of its own and no larger than its
 * content (an `<img>`, or a heading made `fit-content`), or the picture that flies would carry
 * empty space.
 */
export type CinemaPart = "surface" | "body" | "logo" | "name";

export const cinemaTransitionName = (part: CinemaPart, id: string) => `cinema-${part}-${id}`;

/** The class each piece's group gets (globals.css): how it is stacked and how it is drawn. */
const FLIGHT_CLASS: Record<CinemaPart, string> = {
  surface: "card-surface-flight",
  body: "card-body-flight",
  logo: "card-mark-flight",
  name: "card-mark-flight",
};

export function CinemaFlight({
  id,
  part,
  children,
}: {
  id: string;
  part: CinemaPart;
  children: ReactNode;
}) {
  return (
    <ViewTransition name={cinemaTransitionName(part, id)} share={FLIGHT_CLASS[part]} default="none">
      {children}
    </ViewTransition>
  );
}
