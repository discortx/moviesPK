import type { Widen } from "./types";

/**
 * The text of single pages, in English: titles for search engines, About, Privacy, Terms,
 * Status, the footer. Read on the server only (`pagesOf`, index.ts), so none of it is in the
 * browser's script. The same rules as en.ts; `{site}` is the site's name.
 */
const enPages = {
  site: {
    description: "Movies playing at cinemas near you in Pakistan.",
    skip: "Skip to main content",
  },
  home: {
    title: "{site} · Movie Showtimes in Pakistan Today",
    description:
      "Movie showtimes today at Cinepax, Cinestar, CineGold and more cinemas in Lahore, Karachi, Islamabad and other cities, for the next two weeks.",
  },
  city: {
    title: "Movies in {city} Today · Cinema Timings",
    /** With the day's cinemas by name; `description` when they could not be loaded. */
    named: "Movies {when} at {cinemas} in {city}, with showtimes and timings.",
    namedMore: {
      one: "Movies {when} at {cinemas} and {n} more cinema in {city}, with showtimes and timings.",
      other:
        "Movies {when} at {cinemas} and {n} more cinemas in {city}, with showtimes and timings.",
    },
    description:
      "Movies playing today at every cinema in {city}, with showtimes and timings for the next two weeks.",
  },
  movies: {
    title: "Movies in Cinemas Across Pakistan",
    nextDay: "More movies on {day}",
    description:
      "Browse films by date, language and format, then check which cinemas in Pakistan have published screenings.",
  },
  cinemas: {
    title: "Cinemas in Pakistan by City",
    description:
      "Find a cinema in Pakistan by city or distance. Check branch addresses, directions and available screening times.",
    failed: "Couldn't load cinemas. Reload the page to try again.",
  },
  soon: {
    title: "Coming Soon to Cinemas in Pakistan",
    description:
      "Upcoming movies and the release dates cinemas in Pakistan have announced, week by week. Showtimes appear here once cinemas publish them.",
  },
  search: { description: "Find a movie or a cinema." },
  movie: {
    title: "{title} Showtimes in Pakistan",
    description:
      "Check published screening dates, cities and cinema booking options for {title} in Pakistan.",
    /** While the movie is only announced. */
    soonTitle: "{title} Release Date in Pakistan",
    soonDescription:
      "When {title} comes to cinemas in Pakistan: the date each cinema chain has announced. Showtimes appear here once they are published.",
    trailer: "Trailer",
    newTab: "(opens in a new tab)",
    more: "More",
    less: "Less",
    /** Over an English synopsis on an Urdu page; empty in English. */
    synopsisNote: "",
  },
  cinema: {
    title: "{cinema} · Cinema Showtimes",
    description:
      "Check published film times, directions and booking information for {cinema} at {address}.",
    directions: "Directions",
    website: "Cinema website",
  },
  notFoundTitle: "Page not found",
  movieGone: {
    metaTitle: "Movie not found",
    title: "This movie isn't showing anymore",
    lead: "It may have left cinemas, or the link may be old. See what's showing now instead.",
  },
  footer: {
    tag: "Pakistan's cinema showtimes, in one place",
    about:
      "Showtimes from cinemas in {n} cities, checked every day. Pick a movie, pick a time, then book with the cinema.",
    browse: "Browse",
    allMovies: "All Movies",
    now: "Now Showing",
    allCinemas: "All Cinemas",
    tomorrow: "Tomorrow's Movies",
    cities: "Cities",
    company: "Company",
    links: {
      about: "About",
      privacy: "Privacy",
      terms: "Terms",
      status: "Status",
      contact: "Contact",
    },
    madeBy: "For Pakistanis by Pakistanis",
  },
  status: {
    label: "Data status",
    title: "Scraper status",
    description: "How fresh the showtimes are for each cinema on {site}.",
    lead: "{site} reads each cinema's public website several times a day. If a cinema is not up to date, its last good showtimes stay on the site with the time they were updated.",
    unavailable: "The status is not available right now. Try again in a few minutes.",
    caption: "Each cinema's state and when it was updated",
    columns: {
      cinema: "Cinema",
      state: "State",
      success: "Last successful update",
      asOf: "Showtimes as of",
    },
    runs: { one: "Last run", other: "Last {n} runs" },
    run: "{when}: {job} run, {state}",
    notYet: "Not yet",
    states: {
      ok: "Check succeeded",
      empty: "No shows listed",
      review: "Source needs review",
      stale: "Schedule may be outdated",
      partial: "Partly updated",
      failed: "Last update failed",
      blocked: "Blocked by the site",
      drift: "Site changed, fixing",
      unknown: "Not checked yet",
    },
  },
  about: {
    label: "About",
    title: "About {site}",
    description:
      "Why {site} exists, which cinemas in Pakistan it covers, where its showtimes come from, and how to contact us.",
    lead: "What is playing at cinemas across Pakistan, with showtimes, in one place. {site} is free to use: no ads, no tracking, no ticket sales.",
    why: {
      title: "Why it exists",
      one: "Cinemas in Pakistan list their showtimes on their own separate websites. Finding out where a movie is playing tonight can mean opening them one by one.",
      two: "{site} puts them side by side, so you can choose the movie first and then the cinema and time that suit you. It is made in Pakistan, for people in Pakistan.",
    },
    how: {
      title: "How it works",
      steps: [
        { name: "Collect", text: "We read each cinema's own website several times a day." },
        {
          name: "Match",
          text: "The same movie at different cinemas goes on one page, with its poster and details.",
        },
        {
          name: "Compare",
          text: "Pick a city and a day, and see every cinema showing it, up to two weeks ahead.",
        },
        {
          name: "Book",
          text: "Tap a time to open the cinema's own website, and buy your ticket there.",
        },
      ],
    },
    covered: "Cities and cinemas covered",
    source: {
      title: "Where the showtimes come from",
      /** {robots} is `robots.txt`. */
      read: "From each cinema's own public website, refreshed several times a day, slowly, and only where the site's {robots} allows it. A site that refuses us is never worked around; that cinema is left out.",
      change:
        "Times can change at short notice. Always check the cinema's booking page before you go; each showtime links to it.",
      seats:
        "Seat availability is shown only where a cinema publishes it on a public page we can read. Many cinemas show seats only once you start booking, so you will often see “Seat status not available”. The cinema's own site is always the source of truth.",
      fresh: "How fresh each cinema's data is: {link}.",
      freshLink: "status page",
    },
    info: {
      title: "Movie information and posters",
      text: "Titles, synopses, genres and posters come from {link}.",
      link: "The Movie Database (TMDB)",
    },
    faq: {
      title: "Common questions",
      items: [
        {
          q: "Can I book a ticket here?",
          a: "No. We never sell tickets or take payments. You book and pay on the cinema's own website.",
        },
        {
          q: "How fresh are the showtimes?",
          a: "They are checked several times a day. If a cinema has not been updated for more than six hours, its page says so.",
        },
        {
          q: "Why is my cinema missing?",
          a: "Its website may not publish showtimes, may not allow them to be read automatically, or we may not have added it yet. Email us its name and city.",
        },
        {
          q: "Something is wrong. How do I report it?",
          a: "Email us the movie, the cinema and the time, and we will check it against the cinema's website. The address is {below}.",
        },
      ],
      below: "below",
    },
    contact: {
      title: "Contact and data removal",
      text: "Questions, corrections, or a cinema that wants its listings removed: email {email}. Removal requests are acted on promptly and confirmed by reply.",
      links: "{privacy} and {terms}",
      privacy: "Privacy",
      terms: "Terms of use",
    },
    part: {
      title: "Part of Wadi",
      text: "{site} is one of the Wadi sites: free, informational websites made for Pakistan, by Pakistanis. Each one covers a single subject and aims to be a source you can trust on it.",
    },
    more: {
      title: "More from Wadi",
      /** By the site's address. */
      sites: {
        mobile: "Smartphone prices, specs and benchmarks for buyers in Pakistan.",
        tekken: "Pakistan's Tekken players, with their matches and results.",
        internet: "Internet providers in Pakistan, compared by area, with reviews.",
      },
    },
  },
  privacy: {
    label: "Your data",
    title: "Privacy",
    description: "{site} keeps your location on your device and uses no trackers or cookies.",
    lead: "{site} keeps your location on your device, and uses no trackers, no cookies and no accounts.",
    location: {
      title: "Your location stays on your device",
      ask: "We ask for your location only when you press “Use my location”. Your browser asks your permission first.",
      /** {never} is `never`, in bold. */
      sent: "Distances to cinemas are worked out in your browser. Your coordinates are {never} to {site} or anyone else: no request contains them.",
      never: "never sent",
      saved:
        "Your chosen city or location is saved in your browser's local storage so the site remembers it. “Forget my location” deletes it, and so does clearing your browser's site data.",
    },
    trackers: {
      title: "No trackers, no cookies",
      text: "{site} uses no analytics, no advertising, no cookies and no third-party scripts. We do not have accounts and do not collect personal data.",
    },
    /** In place of the lines above once the site has its language switch, which saves a cookie. */
    withSwitch: {
      description:
        "{site} keeps your location on your device and uses no trackers. One cookie remembers your language.",
      lead: "{site} keeps your location on your device, and uses no trackers and no accounts. Its one cookie remembers your language.",
      trackers: {
        title: "No trackers",
        text: "{site} uses no analytics, no advertising and no third-party scripts. We do not have accounts and do not collect personal data.",
      },
      cookie: {
        title: "One cookie, for your language",
        /** {name} is the cookie's name. */
        text: "When you choose English or اردو, your browser saves a cookie called {name} with that choice, so the home page opens in your language next time. It holds nothing else, lasts one year and is shared with the other Wadi sites. If you never use the switch, no cookie is saved. Clearing your browser's site data deletes it.",
      },
    },
    others: {
      title: "Who else sees your requests",
      host: "The site and its data are served by Vercel. Like any web host, it receives your IP address and the address you request, including a search you submit. {site}'s own API logs keep only the path, without the search terms.",
      /** {domain} is `workers.dev`. */
      images:
        "Poster images load from Cloudflare (a {domain} address). Cloudflare receives your IP address and the address of this site, as for any web request.",
      booking: "Booking links open the cinema's own website, which has its own privacy policy.",
    },
    questions: { title: "Questions", text: "See {link}.", link: "Contact and data removal" },
  },
  terms: {
    label: "Using the site",
    title: "Terms of use",
    description:
      "The terms for using {site}: the Wadi terms, and what to know about showtimes, tickets and posters.",
    lead: "{site} is part of Wadi, and the Wadi terms apply here. This page adds what is particular to cinema showtimes.",
    wadi: {
      title: "The Wadi terms",
      one: "One set of terms covers every Wadi site. Read the {link}.",
      link: "Wadi Terms of Service",
      two: "Parts of them are about accounts, comments and ratings. {site} has none of these, so you never need an account here.",
    },
    change: {
      title: "Showtimes can change",
      one: "Showtimes come from the cinemas' own websites and are for information only. A cinema can change or cancel a show at any time, and we can make mistakes, so we cannot promise that every time is right.",
      two: "Always check with the cinema before you book or travel.",
    },
    tickets: {
      title: "Tickets are between you and the cinema",
      text: "We do not sell tickets or take payments. When you book, you do it on the cinema's own website, under its terms. Ask the cinema about prices, refunds, age limits and cancelled shows.",
    },
    names: {
      title: "Names, logos and posters",
      one: "Cinema names and logos, movie titles and posters belong to their owners. Showing them here does not mean that a cinema or studio endorses {site}.",
      two: "Where movie information comes from: {link}.",
      link: "About",
    },
    fair: {
      title: "Fair use of the site",
      text: "Use the site freely for yourself, and share links to it. Please do not copy its listings in bulk with automated tools or republish them, or send so many requests that the site slows down for others. If you need the data for something, ask us first.",
    },
    questions: {
      title: "Questions",
      text: "For questions, corrections, or to have something removed, email {email}. How we handle your data: {link}.",
      link: "Privacy",
    },
  },
};

export default enPages;

export type Pages = Widen<typeof enPages>;
