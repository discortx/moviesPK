"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { useLocale } from "../features/locale/LocaleProvider";
import { localPath } from "../lib/locale";

/**
 * Every link inside the site: Next's Link, given a plain address (`/movies`), going to that page
 * in the language of the page it is on. Use this, not `next/link` (eslint.config.mjs).
 */
export function Link({
  href,
  ...props
}: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={localPath(useLocale(), href)} {...props} />;
}
