import { serializeJsonLd, type JsonLd } from "../lib/seo";

/** One JSON-LD block (plan §9.3). The payload is escaped by `serializeJsonLd`. */
export function JsonLdScript({ data }: { data: JsonLd | JsonLd[] }) {
  return (
    <script
      type="application/ld+json"
      // Escaped: every "<" is <, so the content cannot end the script element.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
