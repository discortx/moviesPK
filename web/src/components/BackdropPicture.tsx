import type { ComponentPropsWithRef } from "react";
import { BACKDROP_PHONE_MEDIA, type BackdropSources } from "../lib/images";

type ImgProps = Omit<ComponentPropsWithRef<"img">, "src" | "srcSet" | "sizes" | "alt">;

/**
 * A backdrop `<img>` (full width, decorative). When the backdrop has its w640 phone copy, the
 * image sits in a `<picture>` whose source sends narrow screens to it (audit F-007); the
 * `<picture>` is `display: contents`, so the slide's and header's layout never see it. Without
 * the phone copy it is the plain `<img>` it always was.
 */
export function BackdropPicture({ sources, ...img }: { sources: BackdropSources } & ImgProps) {
  const el = (
    // eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image
    <img src={sources.src} srcSet={sources.srcSet} sizes="100vw" alt="" {...img} />
  );
  if (!sources.phone) return el;
  return (
    <picture className="backdrop-picture">
      <source media={BACKDROP_PHONE_MEDIA} srcSet={sources.phone} />
      {el}
    </picture>
  );
}
