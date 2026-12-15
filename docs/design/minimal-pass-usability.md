# Minimal pass: usability test

The acceptance test for design.md §0.6. Run it three times:

1. **Baseline:** on the live site, **before PR 1 is merged**.
2. After PR 4 (movie page).
3. After PR 5 (cinema and search pages).

## Set-up

- 5 people who have never used the site. Each uses their own phone and their usual browser.
- Open `https://cinema.wadi.pk/` on their phone before you start, so the home page is the starting point.
- One person at a time, about 10 minutes each.
- Don't help or hint. If someone asks, say "do whatever you'd normally do". If they're stuck for 60 seconds, mark the task as not completed and move on.
- A tap is any tap on the page (links, buttons, the city menu, a day). Scrolling is not a tap. Typing in search counts as one tap for the field, plus one for each result chosen.
- Time each task from the end of reading it aloud to the moment the goal is on screen.

## Tasks

Fill in {X} and {cinema} before each round. Use the same movie and cinema for all 5 people in a round, and one that is showing on the day.

| # | Read aloud | Goal on screen |
|---|---|---|
| 1 | "Find the movie {X}." | {X}'s movie page |
| 2 | "Find where {X} is showing in Lahore, and at what times." | {X}'s Lahore showtimes |
| 3 | "Find the cinema nearest to where you are now." | The nearest cinema at the top of a list, or its page |
| 4 | "Go back to the home page. Pick any movie and open the page where you'd book a ticket for one of its shows." | A cinema's booking page in a new tab |
| 5 | "Find what {cinema} is showing tomorrow." | {cinema}'s page with Tomorrow chosen |

## Pass criteria

- **Task 4** takes at most **2 taps** (a poster, then a time) for at least 4 of 5 people.
- **Every task** is completed without help by at least 4 of 5 people.
- **No task** takes longer, on median, than in the baseline.

## Results

Copy this table for each round and each person.

Round: ______ (baseline / after PR 4 / after PR 5) · Date: ______ · Person: __ of 5 · Phone and browser: ______

| Task | Taps | Time (s) | Done without help (Y/N) | Where they hesitated or went wrong |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

### Round summary

| Round | Task 4: ≤ 2 taps (of 5) | Tasks done unaided (lowest of the 5 tasks, of 5) | Median time per task (1 / 2 / 3 / 4 / 5) | Pass |
|---|---|---|---|---|
| Baseline | | | | — |
| After PR 4 | | | | |
| After PR 5 | | | | |

The automated part of task 4 runs on every PR in `web/e2e/flows.spec.ts`. That test checks that a home movie card opens its page, that each time chip links to the showtime's `bookingUrl` in a new tab, and that a show without one is not a link. It is added in PR 4.
