// Quartzdocs Vite preset: ashlar() with Quartzdocs' MDX components, Tailwind for
// the AshlarUI styles, the site index as a virtual module, and the Markdown files
// for people and agents (`/docs/x.md`, `/llms.txt`, `/llms-full.txt`).

import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { ashlar, type AshlarViteOptions } from "ashlarjs/vite";
import type { Plugin, PluginOption, ViteDevServer } from "vite-plus";
import { llmsFullTxt, llmsTxt, pageMarkdown, scanDocs, type ContentEntry } from "./content.ts";
import type { QuartzdocsConfig, ResolvedConfig, SiteData } from "./types.ts";

export type { QuartzdocsConfig, GroupConfig, GroupIcon, NavLink } from "./types.ts";

export type QuartzdocsOptions = QuartzdocsConfig & {
  /** Options for the underlying `ashlar()` preset (deploy, i18n, redirects, ...). */
  ashlar?: AshlarViteOptions;
};

const SITE_ID = "virtual:quartzdocs/site";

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

function sitePlugin(config: ResolvedConfig): Plugin {
  let root = process.cwd();
  let entries: ContentEntry[] = [];
  const scan = () => (entries = scanDocs(root, config));
  const siteData = (): SiteData => ({
    config,
    pages: entries.map(({ body: _body, ...page }) => page),
  });

  const watch = (server: ViteDevServer) => {
    const dir = path.resolve(root, config.docs.dir) + path.sep;
    let previous = JSON.stringify(siteData());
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
        const next = JSON.stringify(siteData());
        if (next === previous) return;
        previous = next;
        // Titles, groups or headings changed: the sidebar, search and outline read them.
        for (const env of Object.values(server.environments)) {
          const mod = env.moduleGraph.getModuleById("\0" + SITE_ID);
          if (mod) env.moduleGraph.invalidateModule(mod);
        }
        server.ws.send({ type: "full-reload" });
      }, 80);
    };
    server.watcher.on("add", onEvent);
    server.watcher.on("unlink", onEvent);
    server.watcher.on("change", onEvent);
  };

  return {
    name: "quartzdocs:site",
    configResolved(resolved) {
      root = resolved.root;
      scan();
    },
    resolveId(id) {
      if (id === SITE_ID) return "\0" + SITE_ID;
    },
    load(id) {
      if (id === "\0" + SITE_ID) return `export default ${JSON.stringify(siteData())};`;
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
    sitePlugin(config),
  ];
}
