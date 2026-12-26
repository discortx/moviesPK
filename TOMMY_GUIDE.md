# Guide to this project

This guide explains the `tommy` branch in simple English. Everything here is about the code in
this branch only.

## 1. The project in one minute

Cinemas in Pakistan put their showtimes on many different websites. Cinema Ki Wadi collects them
and shows them in one place. You choose a movie, a city and a day, and you see every cinema that
shows it. The site does not sell tickets. A showtime opens the cinema's own booking page.

There are three programs and one database:

```
Cinema websites          TMDB (movie facts, posters)
       |                      |
       v                      v
   scraper/  (Python) ---------------> image storage (posters)
       |                                     |
       v                                     |
    MongoDB                                  |
       |                                     |
       v                                     |
     api/    (Express, JSON)                 |
       |                                     |
       v                                     v
     web/    (Next.js) ------------------> your browser
```

- The **scraper** is the only part that writes to the database.
- The **API** only reads the database.
- The **website** only talks to the API. It never connects to the database.

## 2. How a showtime goes from the cinema website to the screen

Follow one show: a movie at 7:30 PM at a Cinepax cinema in Lahore.

1. **Start.** `python -m moviespk_scraper run --job full` starts `scraper/.../cli.py`, which calls
   `runner.py`. It works on at most 3 cinemas at the same time.
2. **Ask for permission.** `core/http.py` reads the site's `robots.txt` first. If the page is not
   allowed, it is not requested. Then `core/throttle.py` waits, so that there are at least
   1.5 seconds between two requests to the same website.
3. **Download and read.** The adapter for that chain (`adapters/cinepax.py`) downloads the list and
   turns it into simple rows: title, start time, hall, format, booking link.
4. **Clean.** `pipeline/normalize.py` tidies the title and changes the time from Pakistan time to
   UTC. 7:30 PM in Pakistan becomes 14:30 UTC.
5. **Check.** `pipeline/validate.py` removes bad rows. If more than 20% are bad, nothing is saved
   for this cinema.
6. **Match.** `pipeline/match.py` finds the same movie on TMDB. This is how the movie gets its
   poster, synopsis and genres, and how two cinemas share one movie page.
7. **Save.** `pipeline/upsert.py` writes the movie and the showtime to MongoDB. The show's id is
   made from its details, so saving it twice does not create a copy.
8. **Posters.** `services/images.py` makes small WebP copies of the poster and stores them.
9. **The visitor opens the movie page.** `web/app/movies/[slug]/page.tsx` runs on the server and
   calls `getData("/movies/<slug>/showtimes?city=lahore&date=...")` in `web/lib/api.ts`.
10. **The API answers.** `api/src/app.ts` sends this address to `getMovieShowtimes` in
    `api/src/movies.ts`. It checks the input, asks MongoDB and answers with JSON.
11. **The page is drawn.** `web/components/ShowtimeList.tsx` shows the time. `formatTime` in
    `web/lib/dates.ts` changes 14:30 UTC back to 7:30 PM.
12. **Booking.** The time is a link to the cinema's own booking page.

## 3. Folders and files

### `web/`: the website

Next.js makes a page for every `page.tsx` file in `app/`. The folder name is the address.

| File in `web/app/` | What it does |
|---|---|
| `layout.tsx` | The frame of every page: navbar, page, footer, font |
| `globals.css` | All the styles, with the colours at the top |
| `page.tsx` | Home page `/` |
| `[city]/page.tsx` | City pages such as `/lahore` |
| `movies/page.tsx` | All movies of one day, with filters |
| `movies/[slug]/page.tsx` | One movie and its showtimes at each cinema |
| `cinemas/page.tsx` | All cinemas |
| `cinemas/[id]/page.tsx` | One cinema and its showtimes for each movie |
| `search/page.tsx` | Search for a movie or a cinema |
| `status/page.tsx` | How fresh each cinema's data is |
| `about/`, `privacy/`, `terms/` | Text pages |
| `not-found.tsx`, `error.tsx` | Shown when a page does not exist or fails |
| `sitemap.ts`, `robots.ts` | Files for search engines |

| File in `web/components/` | What it does |
|---|---|
| `Navbar.tsx`, `Footer.tsx` | Top and bottom of every page. The navbar has the search box |
| `CityMenu.tsx` | The city button in the navbar, with "Use my location" |
| `TmdbLogo.tsx` | The TMDB logo, with a link |
| `HomeView.tsx` | The content of the home page and the city pages |
| `HeroSlider.tsx` | The big slider with up to 4 movies |
| `MovieRow.tsx` | A titled group of movies on the home page, such as "Horror nights" |
| `MovieCard.tsx`, `CinemaCard.tsx` | One movie or one cinema in a list |
| `Chips.tsx` | The small rounded labels, such as genres |
| `Poster.tsx`, `ChainLogo.tsx` | A movie poster and a cinema logo |
| `CinemaList.tsx` | The list of cinemas, which can be sorted by distance |
| `NearMeButton.tsx` | Asks the browser for the visitor's location |
| `LinkRow.tsx`, `DateLinks.tsx` | A row of links to choose a city or genre, or a day |
| `MovieFilterForm.tsx` | The filter form on the movies page |
| `ShowtimeList.tsx` | The times, grouped by format and language, with links for booking |

| File in `web/lib/` | What it does |
|---|---|
| `api.ts` | `getData()` asks the API. `makeQuery()` builds the `?city=...` part of an address |
| `types.ts` | The shape of the API's answers |
| `cities.ts` | The 11 cities, and which one is nearest to a place |
| `dates.ts` | Dates and times in Pakistan |
| `movies.ts` | Picks the hero movies, filters, sorts, groups shows, and writes names |
| `distance.ts` | Distance between two places |
| `images.ts` | Addresses of posters and logos |
| `site.ts` | Site name, contact email, TMDB sentence |

Other files: `public/` has the logos and the footer picture, `test/` has the tests, and `next.config.ts` has the security
headers, the redirects and the rule that sends `/api/...` to the API.

### `api/`: the API

| File in `api/src/` | What it does |
|---|---|
| `app.ts` | Starts here. Lists all 12 routes and handles errors. Vercel runs this file |
| `server.ts` | Runs the API on your own computer |
| `db.ts` | One shared connection to MongoDB |
| `movies.ts` | Movie list, one movie, its showtimes, and the days that have shows |
| `cinemas.ts` | Cinema list, one cinema, its showtimes, nearby cinemas |
| `search.ts` | Search |
| `status.ts` | Health check and scraper status |
| `checks.ts` | Checks what the visitor sends, and makes 400 and 404 errors |
| `dates.ts` | Days in Pakistan time |
| `format.ts` | Chooses which fields are sent, and sets the cache time |
| `cities.ts`, `types.ts` | The cities, and the shape of the database documents |

All routes start with `/api/v1`:

| Route | Answer |
|---|---|
| `/health` | Does the API reach the database? |
| `/status` | The last scraper runs of each cinema |
| `/cities` | The cities |
| `/cinemas?city=` | Cinemas |
| `/cinemas/nearby?lat=&lng=` | Cinemas near a place |
| `/cinemas/:id` | One cinema |
| `/cinemas/:id/showtimes?date=` | One cinema's shows on one day |
| `/movies?city=&date=` | Movies on one day |
| `/movies/:slug` | One movie |
| `/movies/:slug/showtimes?city=&date=` | One movie's shows on one day |
| `/days?city=&movie=&cinema=` | Days that still have shows |
| `/search?q=&city=` | Movies and cinemas by name |

The website does not use `/cinemas/nearby`, `/cities` or `/health`. They are there for other users
of the API and for checks.

### `scraper/`: the scraper

This is the full scraper of the main project. It was not simplified, so it is the largest part.
The code is in `scraper/src/moviespk_scraper/`.

| Folder or file | What it does |
|---|---|
| `cli.py`, `runner.py` | Read the command, then run the job for each cinema |
| `adapters/` | One reader for each kind of cinema website |
| `core/` | Downloads, `robots.txt`, waiting, retries, settings, logging |
| `pipeline/` | Clean, check, match, save, and cancel shows that disappeared |
| `services/` | TMDB, posters, storage, health records, alerts, weekly export |
| `db/` | Connection and database functions |
| `models/` | The exact shape of the data |
| `config/cinemas.yml` | The 27 cinemas, with their website and delay |
| `config/cities.yml`, `config/aliases.yml` | The cities, and corrections of movie titles |
| `tests/` | Tests. They use saved copies of cinema pages, not the live websites |

The five adapters that read websites:

| Adapter | Cinemas | How it reads them |
|---|---|---|
| `cinepax.py` | Cinepax | JSON |
| `vista.py` | CineStar, Universal, CUE | One HTML page for each cinema |
| `schedules.py` | The Arena, CineGold | A schedule for each day |
| `nueplex.py` | Nueplex | Chooses the branch first, then reads its pages |
| `chalo.py` | Chalo | One HTML page for each day |

### Other folders

| Folder | What it does |
|---|---|
| `shared/` | Lists (cities, formats, genres) and data rules that the scraper's tests check |
| `scripts/` | Helpers: `create_indexes.js` makes the database indexes, `seed_dev.py` adds sample data |
| `vendor/` | A download helper for the scraper. It is used only when it is turned on |
| `.github/workflows/` | Jobs for GitHub Actions. GitHub runs timed jobs only from the main branch |

### The database

| Collection | One document is |
|---|---|
| `cinemas` | One cinema |
| `movies` | One movie |
| `showtimes` | One show: which movie, which cinema, what time |
| `movie_aliases` | A cinema's spelling of a title and the movie it means |
| `scrape_runs` | The result of one scraper run for one cinema |

## 4. Fifteen likely questions

**1. What problem does the project solve?**
Every cinema chain has its own website. This project collects their showtimes, so you can compare
all cinemas for one movie on one page.

**2. Why are there three programs and not one?**
Each has one job. The scraper writes data, the API reads it, and the website shows it. If a cinema's
website breaks, only the scraper is affected: the site still shows the last saved showtimes.

**3. How do you respect the cinema websites?**
`core/http.py` checks `robots.txt` before each request, and a page that is not allowed is never
requested. If `robots.txt` cannot be read because the server fails, we stop for that site.
`core/throttle.py` sends one request at a time to a website, with at least 1.5 seconds between them.
The scraper also says who it is in its User-Agent.

**4. What happens when a cinema changes its website?**
The adapter cannot read the page, so that cinema's run is marked as failed or "drift". Other cinemas
continue. The old showtimes stay in the database. The status page shows the problem, and the cinema
page shows a note when its data is more than 6 hours old.

**5. How do you avoid saving the same show twice?**
The id of a show is a SHA-1 hash of the cinema, movie, start time, hall and format
(`pipeline/ids.py`). The same show always gets the same id. We use an "upsert": update it if it
exists, or insert it if it does not.

**6. What if a cinema removes a show?**
`pipeline/reconcile.py` counts how often a show is missing. After it is missing in 2 good runs in a
row, its status becomes `cancelled`. The API returns only `active` shows. One miss is not enough,
because it could be a temporary mistake on the website.

**7. How do you know that two different titles are the same movie?**
`pipeline/match.py` cleans the title and searches TMDB. It gives each result a score for how similar
the titles are. 90 or more is a match, 70 to 89 is "provisional", and below 70 is no match. A movie
with no match is still shown, but without TMDB's facts.

**8. Why MongoDB?**
The data is a set of documents, and not all have the same fields: some shows have a hall, some do
not. MongoDB also has a location index (`2dsphere`) for nearby cinemas, and an index that deletes
old documents by itself. We use that to remove shows 7 days after they start.

**9. How do you handle time zones?**
The database stores UTC. Pakistan is always UTC+5, with no summer time. `api/src/dates.ts` finds when
a day in Pakistan starts in UTC, and `web/lib/dates.ts` shows times in Pakistan time. So a show at
12:15 AM is listed under the correct day.

**10. What is server-side rendering, and where do you use it?**
The page is made on the server and arrives as ready HTML. Pages such as `app/movies/page.tsx` are
`async` functions that get their data and return HTML. Only files that start with `"use client"`
also run in the browser: `Navbar`, `CityMenu`, `HeroSlider`, `CinemaList`, `NearMeButton` and `error.tsx`, and
the small components they use. `Navbar` needs it to highlight the page you are on.

**11. How does the hero slider work?**
`pickHeroMovies` in `web/lib/movies.ts` chooses up to 4 movies. The movie at the most cinemas is
first. `HeroSlider.tsx` keeps two values in state: the current slide, and whether it is playing.
`useEffect` starts an 8 second timer for the next slide, and clears it when the slide changes. If the
visitor chooses a slide, it stops. It also does not move for people who turned on "reduce motion".

**12. How do the filters work without JavaScript code?**
`MovieFilterForm.tsx` is a normal HTML form. When you press "Show movies", the browser opens an
address such as `/movies?city=lahore&lang=ur`. The genre buttons are normal links that work the same way. The page reads these values on the server, and
`filterMovies` picks the matching movies. This also means you can share the link.

**13. How does "Use my location" protect privacy?**
`NearMeButton.tsx` asks the browser for the location only after a click. `lib/distance.ts` works out
the distances with the haversine formula, in the browser. The exact location is not sent to our server
and not saved. In the navbar, the button opens the page of the nearest city, so the server learns only
the city.

**14. How do you make it fast without asking the database every time?**
There are two caches. `getData` lets Next.js keep an answer for 5 minutes. The API also tells Vercel
how long to keep its answers (`sendData` in `api/src/format.ts`): 5 minutes for lists of shows, and
never past midnight, because "today" changes then. The database has indexes for the common searches.

**15. How is the site protected?**
The API has only GET routes, so visitors cannot change data. `checks.ts` accepts only known values,
and turns them into plain text, so nobody can send a database command. Passwords are in environment
variables, not in the code. An error shows only a general message. `next.config.ts` sets a Content
Security Policy, so the browser loads files only from our site and our image server.
