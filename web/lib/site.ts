export const SITE_NAME = "Cinema Ki Wadi";
export const CONTACT_EMAIL = "kalime5891@gmail.com";

// TMDB's terms ask every site that uses its data to show this sentence.
export const TMDB_NOTICE = `${SITE_NAME} uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.`;

/** The address of the website, without a "/" at the end. */
export function siteUrl(): string {
  const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (vercelDomain ? `https://${vercelDomain}` : "http://localhost:3000");
  return url.trim().replace(/\/+$/, "");
}
