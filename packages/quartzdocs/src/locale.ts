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
 * The words Quartzdocs itself shows around the docs: header, search, sidebar, page actions,
 * pager and the parts .mdx pages render. Give the current locale's through `DocsLayout labels`,
 * starting from a built-in set (`docsJa`, `docsZhHant`, `docsZhHans`); anything left out stays
 * English. Entries that take a value are functions.
 *
 * The AshlarUI components inside (breadcrumb, outline, code copy buttons, accent names, drawer)
 * take their words and formatting locale from AshlarUI's LocaleProvider instead: see
 * `DocsLayout locale` and `messages`.
 */
export type DocsLabels = {
  // Article
  onThisPage: string;
  previous: string;
  next: string;
  breadcrumb: string;
  /** A sidebar group's name, as configured in `groups`, in the current locale. */
  group: (title: string) => string;
  // Page actions (the "Copy page" split button)
  copyPage: string;
  copied: string;
  morePageActions: string;
  viewMarkdown: string;
  /** "Open in ChatGPT", "Open in Claude". */
  openIn: (app: string) => string;
  /** The question handed to the assistant with the page's URL. */
  askAbout: (url: string) => string;
  // .mdx pages
  linkToSection: string;
  /** Tooltip and spoken name of <Required />. */
  required: string;
  // Header
  /** Accessible name of the logo link. */
  home: (site: string) => string;
  mainNavigation: string;
  openNavigation: string;
  closeNavigation: string;
  star: string;
  starOnGitHub: string;
  /** Accessible name of the stars link once the count loads; `count` is already formatted. */
  githubStars: (count: string) => string;
  theme: string;
  accent: string;
  mode: string;
  light: string;
  dark: string;
  system: string;
  toggleDarkMode: string;
  // Search
  searchDocs: string;
  searchPlaceholder: string;
  searchEmpty: (query: string) => string;
  /** The group of heading matches, and the kind shown on each row. */
  sections: string;
  section: string;
  page: string;
  searchNavigate: string;
  searchOpen: string;
  searchClose: string;
  // Sidebar
  docsNavigation: string;
  filterNavigation: string;
  noPagesMatch: string;
};

export const ENGLISH: DocsLabels = {
  onThisPage: "On this page",
  previous: "Previous",
  next: "Next",
  breadcrumb: "Breadcrumb",
  group: (title) => title,
  copyPage: "Copy page",
  copied: "Copied",
  morePageActions: "More page actions",
  viewMarkdown: "View as Markdown",
  openIn: (app) => `Open in ${app}`,
  askAbout: (url) => `Read ${url} so I can ask questions about it.`,
  linkToSection: "Link to this section",
  required: "Required",
  home: (site) => `${site} home`,
  mainNavigation: "Main",
  openNavigation: "Open navigation",
  closeNavigation: "Close navigation",
  star: "Star",
  starOnGitHub: "Star on GitHub",
  githubStars: (count) => `GitHub, ${count} stars`,
  theme: "Theme",
  accent: "Accent",
  mode: "Mode",
  light: "Light",
  dark: "Dark",
  system: "System",
  toggleDarkMode: "Toggle dark mode",
  searchDocs: "Search docs",
  searchPlaceholder: "Search pages and sections…",
  searchEmpty: (query) => `No results for “${query}”`,
  sections: "Sections",
  section: "Section",
  page: "Page",
  searchNavigate: "Navigate",
  searchOpen: "Open",
  searchClose: "Close",
  docsNavigation: "Docs",
  filterNavigation: "Filter navigation",
  noPagesMatch: "No pages match.",
};

export const DocsLabelsContext = createContext<() => Partial<DocsLabels> | undefined>(
  () => undefined,
);

/** The labels in effect: English, overridden by the nearest `DocsLayout labels`. */
export function useDocsLabels(): () => DocsLabels {
  const given = useContext(DocsLabelsContext);
  return () => ({ ...ENGLISH, ...given() });
}
