import type { Messages } from "./en";

/**
 * The lines `useMessages` gives outside a `LocaleProvider`: none. The root layout always hands
 * over the page's own lines, so neither language is in the browser's script (English alone
 * took the home page over its 200 KB budget). The unit tests put English here (test/setup.ts).
 */
const fallback: Messages | null = null;
export default fallback;
