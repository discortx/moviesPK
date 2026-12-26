import type { Cinema, MovieListItem } from "@/lib/types";

export function makeCinema(id: string, changes: Partial<Cinema> = {}): Cinema {
  return {
    id,
    chain: "cinepax",
    name: `Cinema ${id}`,
    city: "lahore",
    address: "Main Boulevard",
    websiteUrl: "https://cinema.example",
    location: { lat: 31.47, lng: 74.35 },
    ...changes,
  };
}

export function makeListItem(slug: string, changes: Partial<MovieListItem> = {}): MovieListItem {
  return {
    id: slug,
    slug,
    title: `Movie ${slug}`,
    genres: ["horror"],
    languages: ["ur"],
    rating: {},
    poster: null,
    formats: ["2D"],
    cinemaIds: ["a"],
    nextStartsAt: "2026-12-26T14:30:00Z",
    ...changes,
  };
}
