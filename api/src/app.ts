import express, { type NextFunction, type Request, type Response } from "express";
import { allowOnly, HttpError, notFound } from "./checks.js";
import { getCinema, getCinemaShowtimes, listCinemas, listNearbyCinemas } from "./cinemas.js";
import { CITIES } from "./cities.js";
import { sendData } from "./format.js";
import { getMovie, getMovieShowtimes, listDays, listMovies } from "./movies.js";
import { search } from "./search.js";
import { getHealth, getStatus } from "./status.js";

const app = express();
app.disable("x-powered-by");
app.set("query parser", "simple"); // "?a[b]=1" stays plain text, never an object

// Runs before every route: a safety header, and permission for other websites we trust.
app.use((req: Request, res: Response, next: NextFunction) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.vary("Origin");
  const trusted = (process.env.CORS_ALLOWED_ORIGINS ?? "").split(",").map((text) => text.trim());
  const origin = req.headers.origin;
  if (origin && trusted.includes(origin)) res.set("Access-Control-Allow-Origin", origin);
  next();
});

app.get("/api/v1/health", getHealth);
app.get("/api/v1/status", getStatus);
app.get("/api/v1/cities", (req, res) => {
  allowOnly(req, []);
  sendData(res, CITIES, 3600);
});
app.get("/api/v1/cinemas", listCinemas);
app.get("/api/v1/cinemas/nearby", listNearbyCinemas); // must come before /cinemas/:id
app.get("/api/v1/cinemas/:id", getCinema);
app.get("/api/v1/cinemas/:id/showtimes", getCinemaShowtimes);
app.get("/api/v1/movies", listMovies);
app.get("/api/v1/movies/:slug", getMovie);
app.get("/api/v1/movies/:slug/showtimes", getMovieShowtimes);
app.get("/api/v1/days", listDays);
app.get("/api/v1/search", search);

app.use(() => {
  throw notFound("Not found");
});

// Express sends every error here. It knows this is the error handler by its four parameters.
app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  res.set("Cache-Control", "no-store");
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  // Visitors get a general message. Log only the error's name: its text could hold a password.
  console.error("Error on", req.path, error instanceof Error ? error.name : "unknown");
  res.status(500).json({ error: { code: "internal", message: "Internal server error" } });
});

export default app;
