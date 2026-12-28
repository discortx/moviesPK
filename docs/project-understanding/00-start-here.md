# Start with one screening

Imagine a Lahore cinema adds a 9 pm show for a fictional film called River Lanterns. You open Cinema Ki Wadi a few minutes later. You might see the film, an older schedule, or no listing yet.

That difference makes sense once you know **who learns about the change first**.

1. The cinema publishes its own schedule. A scheduled Python program visits selected sources. This is the scraper. Each family of sites has a reader called an adapter.
2. The scraper translates different descriptions of a show into the same fields. It tries to identify the film. The Movie Database (TMDB) can supply artwork and facts. The cinema still decides the time and where to book.
3. MongoDB saves the film, cinema and screening as separate records. Think of a screening as one meeting between a film and a venue at a particular time. The film can have many meetings.
4. Large picture files go to Cloudflare R2. A record in MongoDB holds a short reference. A separate program serves the picture.
5. The website asks a read-only service for the right city and day. It can reuse earlier answers. Reusing an answer saves time and is called caching.
6. Choosing a screening sends you toward the cinema's booking destination. Cinema Ki Wadi does not take payment or reserve a seat.

If you see no show, start with the selected Pakistan date and cinema. Then check the last successful collection. A broken picture alone points to a different path. The [troubleshooting guide](28-troubleshooting-guide.md) separates these cases.

Continue with [what is implemented](01-project-overview.md), [pictures of the system](02-complete-system-architecture.md) and [worked stories](27-end-to-end-scenarios.md). Keep the [glossary](31-technical-glossary.md) handy.
