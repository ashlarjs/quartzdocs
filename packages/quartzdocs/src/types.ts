import type { TocHeading } from "ashlarjs";

export type NavLink = { title: string; href: string };

/** Icons a sidebar group can show; AshlarUI's icon set. */
export type GroupIcon =
  | "book"
  | "box"
  | "sliders"
  | "panel"
  | "grid"
  | "navigation"
  | "type"
  | "play"
  | "sparkles"
  | "table"
  | "chart"
  | "bot"
  | "folder"
  | "file"
  | "code"
  | "settings"
  | "globe"
  | "bolt"
  | "server"
  | "plug"
  | "terminal"
  | "puzzle";

export type GroupConfig = { title: string; icon?: GroupIcon };

/** AshlarUI's palettes: whole-theme presets grown from four stops (@ashlar-ui/tokens). */
export type PaletteId =
  | "original"
  | "wonder-horizon"
  | "keynote-solar"
  | "velvet-eclipse"
  | "aurora-slate"
  | "opera-rose"
  | "kyoto-dusk"
  | "glacier-violet"
  | "copper-mirage"
  | "emerald-nocturne"
  | "titanium-mist";

export type Palette = {
  id: PaletteId;
  /** Two words; the second is set in italic in galleries. */
  name: string;
  collection: string;
  line: string;
  /** Light to dark. */
  stops: [string, string, string, string];
};

export type QuartzdocsConfig = {
  /** Site name, in the header and page titles. */
  title: string;
  description?: string;
  /** Inline SVG for the header mark, drawn in `currentColor`. Default: the Quartzdocs mark. */
  logo?: string;
  /** Canonical origin (`https://quartzdocs.dev`), for llms.txt links. Default: ashlar's `siteUrl`. */
  siteUrl?: string;
  /** Repository URL; adds a GitHub link to the header. */
  github?: string;
  /** Header links. Default: the docs home. */
  links?: NavLink[];
  /** A primary button at the end of the header. */
  cta?: NavLink;
  docs?: {
    /** Folder of the docs pages. Default "src/routes/docs". */
    dir?: string;
    /** URL they are served under. Default "/docs". */
    base?: string;
  };
  /**
   * Sidebar groups, in order. A page's group is its `group` frontmatter, else
   * its first folder ("getting-started/x.mdx" → "Getting started"), else
   * `defaultGroup`. Groups not listed follow, in the order of their pages.
   */
  groups?: (string | GroupConfig)[];
  /** Group of top-level pages without a `group`. Default "Getting started". */
  defaultGroup?: string;
  /**
   * The site's palette: one of AshlarUI's whole-theme presets. Readers can pick another
   * (applyPalette); their pick is kept. Default: "original", the neutral theme.
   */
  palette?: PaletteId;
  /**
   * How the docs sit on wide screens. "full": the sidebar at the left edge, the page filling
   * the rest, its outline at the right edge. "centered": header, sidebar, page and outline in
   * one centred frame with hairline rails. Default "full".
   */
  layout?: DocsLayoutMode;
};

export type DocsLayoutMode = "full" | "centered";

/** What the `header` module may export. Each is optional. */
export type HeaderSlots = {
  /** Replaces the section links. Gets them, their class, and whether one is the current section. */
  HeaderNav?: (props: {
    links: NavLink[];
    linkClass: string;
    isCurrent: (href: string) => boolean;
  }) => import("@solidjs/web").JSX.Element;
  /** Before the theme menu: a language menu, say. */
  HeaderActions?: () => import("@solidjs/web").JSX.Element;
  /** After the mobile menu, before `cta`: an account link, say. */
  HeaderEnd?: (props: { linkClass: string }) => import("@solidjs/web").JSX.Element;
};

export type ResolvedConfig = Omit<
  Required<QuartzdocsConfig>,
  "logo" | "siteUrl" | "github" | "cta" | "docs" | "groups" | "description" | "palette"
> & {
  palette: PaletteId;
  description: string;
  logo: string | null;
  siteUrl: string | null;
  github: string | null;
  cta: NavLink | null;
  docs: { dir: string; base: string };
  groups: GroupConfig[];
};

/** A page in the site index every page ships: enough for the sidebar and pager. */
export type DocsPage = {
  url: string;
  title: string;
  group: string;
};

/** What only the page itself (and search) needs; loaded per page. */
export type PageMeta = {
  description: string;
  toc: TocHeading[];
};

export type SiteData = {
  config: ResolvedConfig;
  pages: DocsPage[];
};

/** One search result: a page, or a section of one. */
export type SearchEntry = {
  group: string;
  title: string;
  href: string;
  description?: string;
  kind: "page" | "heading";
  /** For a heading: the page it belongs to. */
  parent?: string;
};
