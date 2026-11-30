import { createHash } from "node:crypto";
import type { RequestHandler } from "express";

/**
 * `ETag` from the response's data (plan P3-02). Express's built-in ETag hashes the whole
 * body, which includes `meta.generatedAt` and so changes on every request; this one hashes
 * `data` and `meta.dataAsOf` only, so an unchanged answer keeps its tag and a matching
 * `If-None-Match` gets `304 Not Modified` with no body. Only 200 JSON responses are tagged.
 */
export function dataTag(body: unknown): string {
  const b = (body ?? {}) as { data?: unknown; meta?: { dataAsOf?: unknown } };
  const hash = createHash("sha256")
    .update(JSON.stringify([b.data ?? null, b.meta?.dataAsOf ?? null]))
    .digest("base64url")
    .slice(0, 27);
  return `"${hash}"`;
}

function matches(header: string | undefined, tag: string): boolean {
  if (!header) return false;
  if (header.trim() === "*") return true;
  return header.split(",").some((t) => t.trim().replace(/^W\//, "") === tag);
}

export function etag(): RequestHandler {
  return (req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode !== 200) return json(body);
      const tag = dataTag(body);
      res.set("ETag", tag);
      if (matches(req.get("If-None-Match"), tag)) {
        res.status(304).end();
        return res;
      }
      return json(body);
    };
    next();
  };
}
