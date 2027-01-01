import { CITIES } from "../lib/cities";
import type { Widen } from "./types";

/**
 * Every line the site itself writes, in English (design.md §0.6, M26). `ur.ts` has the same
 * lines in Urdu: a line missing there is a type error. Movie and cinema names, addresses and
 * story descriptions are data, not lines, and stay as their source writes them.
 *
 * - `{name}` marks a place filled in by `fill`, `rich` or `plural` (format.ts).
 * - `{ one, other }` is a pair for `plural`; `{n}` is the number.
 * - Whole sentences only. Never join two lines to make a third: word order differs in Urdu.
 *
 * The page hands its language's lines to the browser once (LocaleProvider), so import this file
 * only on the server. The text of single pages is in pages.en.ts.
 */
const en = {
  /** City names by slug. */
  cities: Object.fromEntries(CITIES.map((c) => [c.slug, c.name])) as Record<string, string>,
  allCities: "All cities",
  /** Genres by slug; one not listed is written from its slug ("science-fiction"). */
  genres: {} as Record<string, string>,
  languages: {
    ur: "Urdu",
    en: "English",
    pa: "Punjabi",
    hi: "Hindi",
    ps: "Pashto",
    sd: "Sindhi",
    other: "Other",
  } as Record<string, string>,
  /** Joins two languages of one filter: "Urdu or Punjabi". */
  or: " or ",
  listComma: ", ",

  /** A place in a sentence; fills `{place}`. */
  place: { city: "in {city}", all: "in all cities", any: "in any city", every: "in every city" },
  /** A day in a sentence; fills `{when}`. */
  when: { today: "today", tomorrow: "tomorrow", on: "on {day}" },
  dates: {
    /** Sunday first; short names for the day buttons. */
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"],
    /** "Mon, 30 Nov". */
    long: "{weekday}, {day} {month}",
    time: "{time} PKT",
    dayTime: "{day}, {time}",
    asOf: "as of {time} PKT",
    today: "Today",
    tomorrow: "Tomorrow",
    nav: "Date",
    more: "More dates",
    choose: "Choose a date",
    every: "Every date",
    none: "no shows listed yet",
    midnight: "Shows after midnight are listed under the next day.",
  },
  runtime: { hm: "{h}h {m}m", h: "{h}h", m: "{m}m" },
  distance: { km: "{n} km", m: "{n} m", label: "approx. straight-line distance" },

  close: "Close",
  done: "Done",
  tryAgain: "Try again",
  seeAll: "See all",
  movies: "Movies",
  cinemas: "Cinemas",
  showtimes: "Showtimes",
  movieCount: { one: "{n} movie", other: "{n} movies" },
  cinemaCount: { one: "{n} cinema", other: "{n} cinemas" },
  allCinemasCount: { one: "All {n} cinema", other: "All {n} cinemas" },
  unavailable: "Showtimes are not available right now. Please try again shortly.",
  loadFailed: "Couldn't load showtimes.",
  loading: "Loading showtimes…",
  rated: "Rated {certificate}",
  details: "Details",
  formats: "Formats",

  /** Coming soon (design.md M34). */
  soon: {
    title: "Coming soon",
    lead: "Movies that Pakistan's cinemas have announced but not scheduled yet. Dates come from each cinema and can change.",
    later: "Later",
    empty: "No movies are announced right now. New ones appear here as soon as cinemas list them.",
    from: "In cinemas from {day}",
    none: "No showtimes yet. They appear here as soon as cinemas publish them, usually a few days ahead.",
    announced: "Announced so far",
    dates: "Release dates",
    day: "{day} {month}",
    weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    months: [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ],
  },
  nav: {
    home: "{site}, home",
    primary: "Primary",
    sections: "Sections",
    menu: "Menu",
    homeTab: "Home",
    search: "Search",
    searchTitle: "Search (/)",
    closeSearch: "Close search",
    clearSearch: "Clear search",
    searchLabel: "Search movies or cinemas",
    placeholder: "Movies, genres or cinemas",
    searching: "Searching {city}…",
    searchingAll: "Searching all cities…",
    nothing: "Nothing matches “{q}”",
    help: "Check the spelling, or try a genre or a cinema.",
    suggestions: "Suggestions",
    results: "Search results",
    popular: "Popular in {city}",
    popularAll: "Popular in all cities",
    seeAll: "See all results",
    city: "City: {city}",
    chooseCity: "Choose a city",
    language: "Language",
  },
  location: {
    use: "Use my location",
    finding: "Finding your location…",
    denied: "Location permission was denied.",
    timeout: "Finding your location took too long.",
    missing: "Your location isn't available on this device.",
    pickList: "Choose a city from the list.",
    pickMenu: "Choose a city from the menu at the top instead.",
    why: "To list the nearest first. Your location stays on this device.",
    nearest: "Nearest first, from your location.",
    change: "Change",
  },

  hero: {
    label: "Featured movies",
    about: "About the movie",
    choose: "Choose a movie",
    play: "Play the slideshow",
    pause: "Pause the slideshow",
    next: "Next show · {day}",
    showingTomorrow: "Showing tomorrow",
    where: "City and format",
    showtimesFor: "Showtimes for {title}",
  },
  /**
   * The two animated headlines, a word at a time; the second line gets the brush stroke.
   * `accent` is the word (counting from 0) with its own movement.
   */
  taglines: {
    top: {
      first: ["All", "of", "{place}'s", "showtimes,"],
      second: ["in", "one", "place"],
      accent: 3,
    },
    cinemas: { first: ["Find", "the", "screen"], second: ["closest", "to", "you"], accent: 2 },
    pakistan: "Pakistan",
  },
  home: {
    now: "Now showing",
    nowIn: "Now showing in {city}",
    /** The heading's line; `{movies}` is `movieCount`, `{when}` is today or tomorrow. */
    counts: { one: "{movies} at {n} cinema {when}", other: "{movies} at {n} cinemas {when}" },
    /** The same with two cities or more. */
    countsInCities: "{movies} at {cinemas} cinemas in {cities} cities {when}",
    updated: "Updated {time} PKT",
    seeAllMovies: "See all movies",
    rolled: "No more shows today {place}, so these are tomorrow's.",
    empty: "No more shows today {place}.",
    seeTomorrow: "See tomorrow's movies",
    rows: {
      "urdu-punjabi": {
        title: "In Urdu and Punjabi",
        all: "All Urdu and Punjabi movies",
        rest: "Urdu and Punjabi movies",
      },
      horror: { title: "Horror nights", all: "All horror movies", rest: "horror movies" },
      action: { title: "Action", all: "All action movies", rest: "action movies" },
    } as Record<string, { title: string; all: string; rest: string }>,
    /** A city's cinemas with their next times: "Cinemas · Thu, 31 Dec". */
    cinemasOn: "Cinemas · {day}",
    /** After three times of a movie. */
    moreTimes: "{n} more",
    moreMovies: { one: "{n} more movie", other: "{n} more movies" },
    ended: "No more shows today.",
    rowBack: "{title}: back",
    rowMore: "{title}: more",
  },
  card: {
    new: "New",
    noPoster: "No poster",
    noPosterFor: "{title} (no poster)",
    poster: "Poster: {title}",
  },
  list: {
    inCity: "Movies in {city}",
    genre: "Genre",
    lang: "Language",
    format: "Format",
    sort: "Sort",
    all: "All",
    sorts: { cinemas: "Most cinemas", newest: "Newest", az: "A–Z" },
    filters: "Filters",
    filtersActive: "Filters, {n} active",
    active: "Active filters",
    remove: "Remove {name}",
    clearAll: "Clear all",
    clear: "Clear filters",
    show: { one: "Show {n} movie", other: "Show {n} movies" },
    loading: "Loading showtimes {when}…",
    count: { one: "{n} movie {when}", other: "{n} movies {when}" },
    match: "{shown} of {n} movies match",
    rolled: "No more shows today {place}, so this is tomorrow's list.",
    empty:
      "No more shows today {place}. Try tomorrow: times are usually published a few days ahead.",
    emptyDay:
      "No showtimes are listed for {day} yet. Cinemas publish their schedules at different times, so later days can fill in.",
    backToday: "Back to today",
    noMatch: "No movies match these filters.",
    more: "Show more ({n} more)",
  },
  movie: {
    back: "Back",
    share: "Share",
    copied: "Link copied",
    inCity: "Showtimes in {city}",
    inAll: "Showtimes in all cities",
    rolled: "No more shows of {title} today {place}. Showing tomorrow's.",
    note: "Times from each cinema's website · confirm when you book",
    noteAsOf: "Times from each cinema's website · as of {time} PKT · confirm when you book",
    none: "{title} has no showtimes listed {place} {when}. Cinemas publish their schedules at different times, so try another day.",
    moreIn: "More movies in {city}",
    more: "More movies showing",
    showAll: "Show all {n} cinemas",
    listAt: "Showtimes at {cinema}",
  },
  cinema: {
    rolled: "No more shows today. Showing tomorrow's.",
    none: "No shows {when} yet. Times are usually published a few days ahead. Try another day.",
    note: "Times come from each cinema's website. Confirm when you book.",
    language: "Language:",
    all: "All {n} showtimes",
    allOf: "All {n} showtimes of {title}",
    listOf: "Showtimes of {title}",
    loadDayFailed: "Couldn't load showtimes {when}.",
    noneListed: "No cinemas are listed yet.",
    noneListedIn: "No cinemas are listed in {city} yet.",
  },
  ticket: {
    /** For screen readers: "2 movies · today". */
    count: { one: "{n} movie · {when}", other: "{n} movies · {when}" },
    none: "No shows listed · {when}",
    label: { one: "movie {when}", other: "movies {when}" },
    noneLabel: "no shows listed {when}",
    go: "View showtimes",
  },
  chip: {
    night: "{day} night",
    opens: "opens the cinema's site in a new tab",
    available: "seats available",
    fillingLabel: "Few seats left",
    soldOutLabel: "Sold out",
  },
  seats: {
    none: "Seat status not available",
    available: "Seats available",
    info: "Seat info as of {time} PKT",
  },
  stale: {
    note: "Last updated {when}. Times may have changed, so check the cinema's website.",
    title: "Last updated {when}",
    flag: "(times may be old)",
    flagMore: "Last updated {when}",
    bar: "Showtimes may be out of date. Last updated {when}.",
  },
  search: {
    title: "Search",
    placeholder: "Movie or cinema",
    placeholderIn: "Movie or cinema in {city}",
    results: "Results for “{q}”",
    down: "Search is not available right now; showing today's matches.",
    searching: "Searching…",
    count: { one: "{n} result", other: "{n} results" },
    none: "No movies or cinemas match “{q}”.",
    help: "Check the spelling, try a shorter word, or {link}.",
    browse: "browse what's showing {place}",
  },
  notFound: {
    title: "This page isn't showing",
    lead: "The link may be old, or the page may have moved. Showtimes for your city are on the home page.",
    home: "Go to the home page",
  },
  error: {
    label: "Error",
    title: "Something went wrong",
    lead: "This part of the page could not be shown. Showtimes are usually back after a retry.",
    site: "The site could not be shown. Please try again in a moment.",
  },
};

export default en;

export type Messages = Widen<typeof en>;
