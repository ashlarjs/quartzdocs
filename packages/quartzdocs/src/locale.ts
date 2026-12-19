// Locale-prefixed docs. With `ashlar({ i18n })`, /ja/docs/x shows the page at /docs/x; the site
// index keeps the unprefixed URLs, and links follow the locale of the page they are on.

import { extractLocale, i18n, useLocalePath } from "ashlarjs/i18n";
import { createContext, useContext } from "solid-js";

/** The path of a page with its locale prefix removed: "/ja/docs/x" → "/docs/x". */
export function docsPath(pathname: string): string {
  return extractLocale(pathname, i18n).pathname;
}

/** Raw files (the Markdown copies, llms.txt, feeds) are the same in every locale. */
const RAW = /\.(?:md|txt|xml|json)$/;

/**
 * A function that puts a site path into the current locale. External URLs, anchors and raw
 * files pass through unchanged.
 */
export function useHref(): (href: string) => string {
  const lp = useLocalePath();
  return (href) =>
    href.startsWith("/") && !href.startsWith("//") && !RAW.test(href.split(/[?#]/)[0]!)
      ? lp(href)
      : href;
}

/**
 * The words Quartzdocs itself shows around the docs. Give the current locale's through
 * `DocsLayout labels`; anything left out stays English.
 *
 * The AshlarUI components inside (breadcrumb, outline, search, drawer) take their words and
 * formatting locale from AshlarUI's LocaleProvider instead: see `DocsLayout locale` and `messages`.
 */
export type DocsLabels = {
  onThisPage: string;
  previous: string;
  next: string;
  /** A sidebar group's name, as configured in `groups`, in the current locale. */
  group: (title: string) => string;
};

export const ENGLISH: DocsLabels = {
  onThisPage: "On this page",
  previous: "Previous",
  next: "Next",
  group: (title) => title,
};

export const DocsLabelsContext = createContext<() => Partial<DocsLabels> | undefined>(
  () => undefined,
);

/** The labels in effect: English, overridden by the nearest `DocsLayout labels`. */
export function useDocsLabels(): () => DocsLabels {
  const given = useContext(DocsLabelsContext);
  return () => ({ ...ENGLISH, ...given() });
}
