import { posterUrl } from "@/lib/images";
import type { Image } from "@/lib/types";

/** A movie's poster, or a box with its title when there is no picture. */
export function Poster({ poster, title }: { poster: Image | null; title: string }) {
  const url = poster && posterUrl(poster.key, 342);
  if (!url) return <div className="poster poster-empty">{title}</div>;
  // The title is always written next to the poster, so the picture needs no text of its own.
  return <img className="poster" src={url} alt="" width={342} height={513} loading="lazy" />;
}
