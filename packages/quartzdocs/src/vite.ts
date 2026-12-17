// Quartzdocs Vite preset: ashlar() with Quartzdocs' MDX components, Tailwind for
// the AshlarUI styles, the site index as a virtual module, and the Markdown files
// for people and agents (`/docs/x.md`, `/llms.txt`, `/llms-full.txt`).

import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { ashlar, type AshlarViteOptions } from "ashlarjs/vite";
import type { Plugin, PluginOption, ViteDevServer } from "vite-plus";
import { llmsFullTxt, llmsTxt, pageMarkdown, scanDocs, type ContentEntry } from "./content.ts";
import type { QuartzdocsConfig, ResolvedConfig, SearchEntry, SiteData } from "./types.ts";

export type { QuartzdocsConfig, GroupConfig, GroupIcon, NavLink } from "./types.ts";

export type QuartzdocsOptions = QuartzdocsConfig & {
  /** Options for the underlying `ashlar()` preset (deploy, i18n, redirects, ...). */
  ashlar?: AshlarViteOptions;
  /**
   * Root of an AshlarUI checkout the site also imports components from (the
   * AshlarUI docs). Quartzdocs then uses those files in place of its own copies,
   * so each component ships once. Relative to the Vite root.
   */
  ashlarUi?: string;
  /**
   * A module that adds to the header, relative to the Vite root. It may export
   * `HeaderNav` (replaces the section links), `HeaderActions` (before the theme
   * menu), `ThemeMenu` (replaces the theme menu) and `HeaderEnd` (after the mobile
   * menu, before `cta`). See `HeaderSlots`.
   */
  header?: string;
};

const SITE_ID = "virtual:quartzdocs/site";
const META_ID = "virtual:quartzdocs/meta";
const SEARCH_ID = "virtual:quartzdocs/search";
const HEADER_ID = "virtual:quartzdocs/header";

function resolveConfig(options: QuartzdocsOptions): ResolvedConfig {
  const base = ("/" + (options.docs?.base ?? "/docs")).replace(/\/+/g, "/").replace(/(.)\/$/, "$1");
  return {
    title: options.title,
    description: options.description ?? "",
    logo: options.logo ?? null,
    siteUrl: (options.siteUrl ?? options.ashlar?.siteUrl ?? null)?.replace(/\/$/, "") ?? null,
    github: options.github ?? null,
    links: options.links ?? [{ title: "Docs", href: base }],
    cta: options.cta ?? null,
    docs: { dir: options.docs?.dir ?? "src/routes/docs", base },
    groups: (options.groups ?? []).map((g) => (typeof g === "string" ? { title: g } : g)),
    defaultGroup: options.defaultGroup ?? "Getting started",
    accent: options.accent ?? "neutral",
    layout: options.layout ?? "full",
  };
}

/** The files written next to the pages: `<page>.md`, llms.txt and llms-full.txt. */
function markdownFiles(entries: ContentEntry[], config: ResolvedConfig): Map<string, string> {
  const files = new Map<string, string>();
  for (const e of entries) files.set(`${e.url}.md`, pageMarkdown(e));
  files.set("/llms.txt", llmsTxt(entries, config));
  files.set("/llms-full.txt", llmsFullTxt(entries, config));
  return files;
}

function sitePlugin(config: ResolvedConfig, header?: string): Plugin {
  let root = process.cwd();
  let entries: ContentEntry[] = [];
  const scan = () => (entries = scanDocs(root, config));
  const siteData = (): SiteData => ({
    config,
    pages: entries.map(({ url, title, group }) => ({ url, title, group })),
  });
  // One module per page under META_ID, so a page loads only its own outline.
  const metaModule = (url: string) => {
    const e = entries.find((x) => x.url === url);
    return `export default ${JSON.stringify({ description: e?.description ?? "", toc: e?.toc ?? [] })};`;
  };
  const metaIndex = () =>
    `export default {${entries
      .map((e) => `${JSON.stringify(e.url)}: () => import(${JSON.stringify(`${META_ID}${e.url}`)})`)
      .join(",\n")}};`;
  const searchEntries = (): SearchEntry[] =>
    entries.flatMap((p) => [
      { group: p.group, title: p.title, href: p.url, description: p.description, kind: "page" },
      ...p.toc
        .filter((h) => h.depth <= 3)
        .map((h) => ({
          group: p.group,
          title: h.text,
          href: `${p.url}#${h.id}`,
          kind: "heading" as const,
          parent: p.title,
        })),
    ]);
  const snapshot = () => JSON.stringify(entries.map(({ body: _body, ...e }) => e));

  const watch = (server: ViteDevServer) => {
    const dir = path.resolve(root, config.docs.dir) + path.sep;
    let previous = snapshot();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onEvent = (file: string) => {
      if (!file.startsWith(dir) || !/\.mdx?$/.test(file)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          scan();
        } catch (err) {
          server.config.logger.error(`  quartzdocs: ${(err as Error).message}`);
          return;
        }
        const next = snapshot();
        if (next === previous) return;
        previous = next;
        // Titles, groups or headings changed: the sidebar, search and outline read them.
        for (const env of Object.values(server.environments))
          for (const mod of env.moduleGraph.idToModuleMap.values())
            if (mod.id?.startsWith("\0virtual:quartzdocs/")) env.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      }, 80);
    };
    server.watcher.on("add", onEvent);
    server.watcher.on("unlink", onEvent);
    server.watcher.on("change", onEvent);
  };

  const headerModule = () => {
    const slots = ["HeaderNav", "HeaderActions", "ThemeMenu", "HeaderEnd"];
    if (!header) return slots.map((s) => `export const ${s} = undefined;`).join("\n");
    const file = JSON.stringify(path.resolve(root, header));
    return `import * as m from ${file};\n${slots.map((s) => `export const ${s} = m.${s};`).join("\n")}`;
  };

  return {
    name: "quartzdocs:site",
    configResolved(resolved) {
      root = resolved.root;
      scan();
    },
    resolveId(id) {
      if (id === SITE_ID || id === SEARCH_ID || id === HEADER_ID || id.startsWith(META_ID))
        return "\0" + id;
    },
    load(id) {
      if (!id.startsWith("\0virtual:quartzdocs/")) return;
      const name = id.slice(1);
      if (name === SITE_ID) return `export default ${JSON.stringify(siteData())};`;
      if (name === SEARCH_ID) return `export default ${JSON.stringify(searchEntries())};`;
      if (name === HEADER_ID) return headerModule();
      if (name === META_ID) return metaIndex();
      if (name.startsWith(META_ID + "/")) return metaModule(name.slice(META_ID.length));
    },
    configureServer(server) {
      watch(server);
      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
        if (!pathname.endsWith(".md") && !pathname.startsWith("/llms")) return next();
        const body = markdownFiles(entries, config).get(pathname);
        if (body === undefined) return next();
        res.setHeader(
          "content-type",
          `text/${pathname.endsWith(".md") ? "markdown" : "plain"}; charset=utf-8`,
        );
        res.end(body);
      });
    },
    // Written into the client output, so every deploy target serves them as files.
    generateBundle() {
      if (this.environment?.name !== "client") return;
      for (const [file, source] of markdownFiles(entries, config))
        this.emitFile({ type: "asset", fileName: file.slice(1), source });
    },
  };
}

/**
 * Point Quartzdocs' copied AshlarUI files (src/ui) at the checkout's originals,
 * so a site that imports AshlarUI itself does not bundle two copies. A file the
 * checkout lacks keeps the copy.
 */
function ashlarUiPlugin(dir: string): Plugin {
  const pkgRoot = fs.realpathSync(import.meta.dirname) + path.sep;
  const uiPrefixes = [
    path.join(pkgRoot, "ui") + path.sep,
    path.join(pkgRoot, "browser", "ui") + path.sep,
    path.join(pkgRoot, "server", "ui") + path.sep,
  ];
  let ui = "";
  let core = "";
  return {
    name: "quartzdocs:ashlar-ui",
    enforce: "pre",
    configResolved(resolved) {
      const root = path.resolve(resolved.root, dir);
      ui = path.join(root, "packages/ui/src");
      core = path.join(root, "packages/core/src");
      if (!fs.existsSync(ui)) throw new Error(`quartzdocs: no AshlarUI checkout at ${root}`);
    },
    async resolveId(source, importer, options) {
      if (!importer?.startsWith(pkgRoot) || !source.startsWith(".")) return;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return resolved;
      const prefix = uiPrefixes.find((p) => resolved.id.startsWith(p));
      if (!prefix) return resolved;
      const rel = resolved.id.slice(prefix.length);
      const base = rel.startsWith("core" + path.sep)
        ? path.join(core, rel.slice(5))
        : path.join(ui, rel);
      for (const candidate of [
        base,
        base.replace(/\.jsx$/, ".tsx"),
        base.replace(/\.js$/, ".tsx"),
        base.replace(/\.js$/, ".ts"),
      ]) {
        if (fs.existsSync(candidate)) return candidate;
      }
      return resolved;
    },
  };
}

// AshlarUI components, from Quartzdocs' copies (src/ui or dist/ui) or an AshlarUI checkout.
const QD_ROOT = String.raw`quartzdocs[\\/](?:src|dist(?:[\\/](?:browser|server))?)`;
const uiComponent = (names: string) =>
  new RegExp(
    String.raw`(?:${QD_ROOT}[\\/]ui|packages[\\/]ui[\\/]src)[\\/]components[\\/](?:${names})\.[jt]sx?$`,
  );
/**
 * The frame every page draws: header, sidebar and docs layout. What they import
 * comes along (the group includes dependencies), and nothing else does.
 */
const SHELL = [
  new RegExp(String.raw`${QD_ROOT}[\\/](?:index|site|theme)\.[jt]s$`),
  new RegExp(
    String.raw`${QD_ROOT}[\\/]components[\\/](?!search-dialog|mobile-nav-drawer)[\w-]+\.[jt]sx?$`,
  ),
  /^\0virtual:quartzdocs\/(?:site|meta|header)$/,
];
/** What MDX pages render with: code blocks, package-manager tabs, callouts. */
const MDX = [
  new RegExp(String.raw`${QD_ROOT}[\\/]mdx\.[jt]sx?$`),
  uiComponent("code-block|command-copy|tabs|scroll-area|pm-command"),
];
const matches = (patterns: RegExp[]) => (id: string) => patterns.some((p) => p.test(id));

/**
 * Two chunks for the client: the docs frame and the MDX components. Left to
 * itself the bundler splits them into dozens of sub-kilobyte chunks shared
 * with the demos, and on a slow connection every request costs a round trip.
 */
function chunksPlugin(): Plugin {
  return {
    name: "quartzdocs:chunks",
    configEnvironment(name) {
      if (name !== "client") return;
      return {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  { name: "quartzdocs", test: matches(SHELL), priority: 20 },
                  { name: "quartzdocs-mdx", test: matches(MDX), priority: 10 },
                ],
              },
            },
          },
        },
      };
    },
  };
}

/** Quartzdocs on AshlarJS. Use it in place of `ashlar()` in vite.config.ts. */
export function quartzdocs(options: QuartzdocsOptions): PluginOption[] {
  const config = resolveConfig(options);
  const ashlarOptions = options.ashlar ?? {};
  return [
    ...ashlar({
      ...ashlarOptions,
      siteUrl: ashlarOptions.siteUrl ?? config.siteUrl ?? undefined,
      mdx: {
        ...ashlarOptions.mdx,
        components: ashlarOptions.mdx?.components ?? "quartzdocs/mdx",
        titleTemplate: ashlarOptions.mdx?.titleTemplate ?? `%s · ${config.title}`,
      },
    }),
    tailwindcss(),
    sitePlugin(config, options.header),
    chunksPlugin(),
    options.ashlarUi ? ashlarUiPlugin(options.ashlarUi) : null,
  ];
}
