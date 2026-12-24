import type { Locale } from "../lib/locale";
import en, { type Messages } from "./en";
import enPages, { type Pages } from "./pages.en";
import urPages from "./pages.ur";
import ur from "./ur";

/**
 * Both languages' lines, for server components only: a client component importing this, or
 * one of the files, would put the lines in the browser's script. In the browser, use `useMessages()`.
 */
export const messagesOf = (locale: Locale): Messages => (locale === "ur" ? ur : en);
export const pagesOf = (locale: Locale): Pages => (locale === "ur" ? urPages : enPages);
