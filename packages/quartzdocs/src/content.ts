// Build-time side: the docs pages under the docs folder, read as data with
// ashlarjs/content. Feeds the sidebar, search, pager and table of contents
// (virtual:quartzdocs/site), and the Markdown files for people and agents
// (`/docs/x.md`, llms.txt, llms-full.txt).

import path from "node:path";
import { listContent, readContent, slugify } from "ashlarjs/content";
import type { TocHeading } from "ashlarjs";
import type { DocsPage, PageMeta, ResolvedConfig } from "./types.ts";

export type ContentEntry = DocsPage &
  PageMeta & {
    /** Path from the app root, e.g. `src/routes/docs/index.mdx`. */
    file: string;
    order: number;
    body: string;
  };

/**
 * The page's outline in reading order: its h2–h4 headings, and `<Step title>`
 * steps, which render a heading through a component (mdx.tsx), so the MDX
 * compiler's toc has no entry for them.
 */
function outline(body: string, headings: TocHeading[]): TocHeading[] {
  const out: TocHeading[] = [];
  let next = 0;
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    if (/^#{2,4}\s/.test(line) && headings[next]) out.push(headings[next++]!);
    const step = /<Step\s+title="([^"]+)"/.exec(line);
    if (step) out.push({ depth: 2, id: slugify(step[1]!), text: step[1]! });
  }
  return out;
}

const titleCase = (s: string) => s.replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** `getting-started/(guides)/install.mdx` → `/docs/getting-started/install`; null for dynamic routes. */
function urlOf(rel: string, base: string): string | null {
  const parts = rel
    .replace(/\.(mdx|md)$/, "")
    .split(path.sep)
    .filter((p) => !/^\(.*\)$/.test(p));
  if (parts.some((p) => p.includes("["))) return null;
  if (parts.at(-1) === "index") parts.pop();
  return [base, ...parts].join("/").replace(/\/+/g, "/") || "/";
}

export function scanDocs(root: string, config: ResolvedConfig): ContentEntry[] {
  const dir = path.resolve(root, config.docs.dir);
  const entries: ContentEntry[] = [];
  for (const file of listContent(dir)) {
    const rel = path.relative(dir, file);
    const url = urlOf(rel, config.docs.base);
    if (!url) continue;
    const page = readContent(file);
    const fm = page.frontmatter;
    if (fm.draft === true) continue;
    const folder = rel.split(path.sep).filter((p) => !/^\(.*\)$/.test(p));
    const group =
      typeof fm.group === "string"
        ? fm.group
        : folder.length > 1
          ? titleCase(folder[0]!)
          : config.defaultGroup;
    entries.push({
      url,
      file: path.relative(root, file).split(path.sep).join("/"),
      title: typeof fm.title === "string" ? fm.title : titleCase(path.basename(url) || "Docs"),
      description: typeof fm.description === "string" ? fm.description : "",
      group,
      order: typeof fm.order === "number" ? fm.order : 1_000_000, // unordered pages sort last; JSON has no Infinity
      toc: outline(page.body, page.toc),
      body: page.body,
    });
  }

  // Groups in the configured order, then by their first page; pages by order, then title.
  const groupRank = new Map<string, number>();
  config.groups.forEach((g, i) => groupRank.set(g.title, i));
  const firstOrder = new Map<string, number>();
  for (const e of entries)
    firstOrder.set(e.group, Math.min(firstOrder.get(e.group) ?? Infinity, e.order));
  const rank = (g: string) => groupRank.get(g) ?? config.groups.length + (firstOrder.get(g) ?? 0);
  return entries.sort(
    (a, b) =>
      rank(a.group) - rank(b.group) ||
      a.group.localeCompare(b.group) ||
      a.order - b.order ||
      (a.url === config.docs.base ? -1 : b.url === config.docs.base ? 1 : 0) ||
      a.title.localeCompare(b.title),
  );
}

/** The page as Markdown: its title and description, then the body. */
export function pageMarkdown(entry: ContentEntry): string {
  const head = [`# ${entry.title}`, entry.description && `> ${entry.description}`]
    .filter(Boolean)
    .join("\n\n");
  // <Required /> marks a required prop in an API table; Markdown readers get the word.
  return `${head}\n\n${entry.body.replace(/\s*<Required\s*\/>/g, " (required)")}`;
}

/** llms.txt (https://llmstxt.org): the site, then every page as a link to its Markdown. */
export function llmsTxt(entries: ContentEntry[], config: ResolvedConfig): string {
  const origin = config.siteUrl ?? "";
  const lines = [`# ${config.title}`, ""];
  if (config.description) lines.push(`> ${config.description}`, "");
  let group = "";
  for (const e of entries) {
    if (e.group !== group) {
      if (group) lines.push("");
      lines.push(`## ${e.group}`, "");
      group = e.group;
    }
    lines.push(`- [${e.title}](${origin}${e.url}.md)${e.description ? `: ${e.description}` : ""}`);
  }
  return lines.join("\n") + "\n";
}

/** Every page in one file, for tools that read a whole site at once. */
export function llmsFullTxt(entries: ContentEntry[], config: ResolvedConfig): string {
  return [`# ${config.title}`, ...entries.map(pageMarkdown)].join("\n\n---\n\n");
}
