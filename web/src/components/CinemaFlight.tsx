import { ViewTransition, type ReactNode } from "react";

/**
 * A cinema's logo or name as a shared element (design.md §0.6 M18): wherever a cinema is a card
 * or a row that opens its page (the home page's cinema cards, the tickets on /cinemas, the
 * cinema rows on a movie page, search results), its chain logo and its name carry
 * `cinema-logo-{id}` and `cinema-name-{id}`, and the cinema page's header carries the same two.
 * Opening the page flies them from the card into the header, and Back flies them home. Unlike a
 * movie's poster, a cinema is on a page once, so every card is named and the browser pairs the
 * one that was clicked with the header (the others have no partner and do not move).
 *
 * The child must be one element that is a box of its own and no larger than its content (an
 * `<img>`, or a heading made `fit-content` in globals.css), or the picture that flies would carry
 * empty space.
 */
export const cinemaTransitionName = (part: "logo" | "name", id: string) => `cinema-${part}-${id}`;

export function CinemaFlight({
  id,
  part,
  children,
}: {
  id: string;
  part: "logo" | "name";
  children: ReactNode;
}) {
  return (
    <ViewTransition name={cinemaTransitionName(part, id)} share="poster-flight" default="none">
      {children}
    </ViewTransition>
  );
}
