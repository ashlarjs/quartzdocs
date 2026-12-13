// Writes one MDX page per AshlarUI component into src/routes/docs/(components)/,
// from the AshlarUI checkout: the registry (name, title, description, category),
// the hand-written docs in apps/docs/content/docs/<name>.ts, and the examples in
// apps/docs/registry/examples. The checkout is only read.
//
//   node scripts/generate.ts          ASHLAR_UI_DIR overrides ../../../sidebar-index/ashlar-ui

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SITE = "https://ashlarui.com";
const root = path.resolve(import.meta.dirname, "..");
const ashlarUi = path.resolve(
  process.env.ASHLAR_UI_DIR ?? path.join(root, "../../../sidebar-index/ashlar-ui"),
);
const docsApp = path.join(ashlarUi, "apps/docs");
const out = path.join(root, "src/routes/docs/(components)");

type PropDoc = {
  name: string;
  type: string;
  default?: string;
  description?: string;
  required?: boolean;
};
type PartDoc = {
  name: string;
  description?: string;
  extends?: string;
  props: PropDoc[];
  dataAttributes?: { name: string; description: string }[];
};
type ComponentDoc = {
  whenToUse?: string[];
  whenNotToUse?: string[];
  accessibility?: string[];
  keyboard?: { keys: string; action: string }[];
  rtl?: boolean;
  usage: { imports: string; code: string };
  composition?: string;
  examples: { id: string; title: string; description?: string }[];
  api: PartDoc[];
  notes?: { title: string; body: string }[];
};
type RegistryItem = {
  name: string;
  type: string;
  title: string;
  description?: string;
  meta?: { category?: string };
};

if (!fs.existsSync(path.join(ashlarUi, "packages/registry/registry.json"))) {
  console.error(`AshlarUI checkout not found at ${ashlarUi}. Set ASHLAR_UI_DIR.`);
  process.exit(1);
}

/** Examples import the workspace packages; on the page they show the paths users install to. */
const INSTALLED_IMPORTS: [RegExp, string][] = [
  [/(["'])@ashlar-ui\/core\/control-size\1/g, '"@/lib/control-size"'],
  [/(["'])@ashlar-ui\/ui\/icons\1/g, '"@/components/ui/icons"'],
  [/(["'])@ashlar-ui\/ui\/components\/((?:[\w-]+\/)*[\w-]+)\1/g, '"@/components/ui/$2"'],
  [/(["'])@ashlar-ui\/ui\/lib\/nav-menu\1/g, '"@/components/ui/nav-menu"'],
];
const installedSource = (file: string) =>
  INSTALLED_IMPORTS.reduce(
    (s, [re, to]) => s.replace(re, to),
    fs.readFileSync(file, "utf8").trim(),
  );

/**
 * Components whose examples build JSX at module level (`const folder = { icon: <FolderIcon /> }`).
 * On the server every element takes a hydration key from the current owner, and a module
 * has none, so importing them throws "getNextContextId cannot be used under non-hydrating
 * context". Their pages import the examples lazily and render them in the browser only.
 */
const SSR_UNSAFE = new Set(["data-table", "kanban", "schema-tree", "table", "tree-view"]);

/** Categories whose default demo is shown again right to left, as on ashlarui.com. */
const RTL_CATEGORIES = new Set(["Forms", "Navigation", "Overlays", "Data"]);

/**
 * The docs' inline text is Markdown with `code` and [links](/docs/x/). Outside code spans,
 * escape what MDX would read as JSX or expressions; in table cells, also the pipe.
 */
function inline(text = "", cell = false): string {
  const parts = text.replace(/\s*\n\s*/g, " ").split(/(`[^`]*`)/);
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return cell ? part.replace(/\|/g, "\\|") : part;
      return part
        .replace(/[{}<>]/g, (c) => `\\${c}`)
        .replace(/\]\(\/docs\/([a-z0-9-]+)\/?\)/g, "](/docs/$1)")
        .replace(/\|/g, cell ? "\\|" : "|");
    })
    .join("");
}

const code = (value: string, cell = true) =>
  value ? "`" + (cell ? value.replace(/\|/g, "\\|") : value) + "`" : "";

function fence(source: string, lang: string): string {
  const ticks = source.includes("```") ? "````" : "```";
  return `${ticks}${lang}\n${source}\n${ticks}`;
}

const yaml = (value: string) => JSON.stringify(value);
const pascal = (id: string) =>
  id.replace(/(^|[-_ ]+)(\w)/g, (_, __, c: string) => c.toUpperCase()).replace(/\W/g, "");

function page(item: RegistryItem, doc: ComponentDoc): string {
  const category = item.meta?.category ?? "Display";
  const demoFile = path.join(docsApp, "registry/examples", `${item.name}-demo.tsx`);
  const hasDemo = fs.existsSync(demoFile);
  const examples = doc.examples.filter((ex) =>
    fs.existsSync(path.join(docsApp, "registry/examples", item.name, `${ex.id}.tsx`)),
  );

  const clientOnly = SSR_UNSAFE.has(item.name);
  const preview = clientOnly ? "<Preview client>" : "<Preview>";
  const imports = ['import { Preview } from "../../../components/preview.tsx";'];
  const demo = (name: string, spec: string) =>
    clientOnly
      ? `export const ${name} = lazy(() => import("${spec}"));`
      : `import ${name} from "${spec}";`;
  if (clientOnly) imports.push('import { lazy } from "solid-js";');
  if (hasDemo) imports.push(demo("Demo", `@ashlar-ui-examples/${item.name}-demo.tsx`));
  examples.forEach((ex) =>
    imports.push(demo(`Example${pascal(ex.id)}`, `@ashlar-ui-examples/${item.name}/${ex.id}.tsx`)),
  );

  const body: string[] = [];
  if (hasDemo) body.push(`${preview}\n  <Demo />\n</Preview>`);

  body.push(
    "## Install",
    `<PmCommand command="pnpm dlx shadcn@latest add ${SITE}/r/${item.name}.json" />`,
  );

  body.push("## Usage", fence(`${doc.usage.imports.trim()}\n\n${doc.usage.code.trim()}`, "tsx"));
  if (doc.composition) body.push(fence(doc.composition.trim(), "txt"));

  if (doc.whenToUse?.length || doc.whenNotToUse?.length) {
    body.push("## When to use");
    if (doc.whenToUse?.length) body.push(doc.whenToUse.map((l) => `- ${inline(l)}`).join("\n"));
    if (doc.whenNotToUse?.length)
      body.push("Not for:", doc.whenNotToUse.map((l) => `- ${inline(l)}`).join("\n"));
  }

  if (examples.length) {
    body.push("## Examples");
    for (const ex of examples) {
      const file = path.join(docsApp, "registry/examples", item.name, `${ex.id}.tsx`);
      body.push(`### ${inline(ex.title)}`);
      if (ex.description) body.push(inline(ex.description));
      body.push(
        `${preview}\n  <Example${pascal(ex.id)} />\n</Preview>`,
        fence(installedSource(file), "tsx"),
      );
    }
  }

  if (hasDemo && (doc.rtl ?? RTL_CATEGORIES.has(category))) {
    body.push(
      "## Right to left",
      'The same demo inside `dir="rtl"`: logical properties flip padding, icons and keyboard direction.',
      `${preview.replace(">", ' dir="rtl">')}\n  <Demo />\n</Preview>`,
    );
  }

  if (doc.api.length) {
    body.push("## API");
    for (const part of doc.api) {
      body.push(`### ${part.name}`);
      const lead = [
        part.description ? inline(part.description) : "",
        part.extends ? `Takes every prop of ${code(part.extends, false)} as well.` : "",
      ].filter(Boolean);
      if (lead.length) body.push(lead.join(" "));
      if (part.props.length) {
        body.push(
          [
            "| Prop | Type | Default | Description |",
            "| --- | --- | --- | --- |",
            ...part.props.map(
              (p) =>
                `| ${code(p.name)}${p.required ? " (required)" : ""} | ${code(p.type)} | ${code(p.default ?? "")} | ${inline(p.description, true)} |`,
            ),
          ].join("\n"),
        );
      }
      if (part.dataAttributes?.length) {
        body.push(
          [
            "| Data attribute | Description |",
            "| --- | --- |",
            ...part.dataAttributes.map(
              (d) => `| ${code(d.name)} | ${inline(d.description, true)} |`,
            ),
          ].join("\n"),
        );
      }
    }
  }

  if (doc.accessibility?.length || doc.keyboard?.length) {
    body.push("## Accessibility");
    if (doc.accessibility?.length)
      body.push(doc.accessibility.map((l) => `- ${inline(l)}`).join("\n"));
    if (doc.keyboard?.length) {
      body.push(
        [
          "| Keys | Action |",
          "| --- | --- |",
          ...doc.keyboard.map((k) => `| ${code(k.keys)} | ${inline(k.action, true)} |`),
        ].join("\n"),
      );
    }
  }

  if (doc.notes?.length) {
    body.push("## Notes");
    for (const note of doc.notes) body.push(`### ${inline(note.title)}`, inline(note.body));
  }

  return [
    "---",
    `title: ${yaml(item.title)}`,
    `description: ${yaml(item.description ?? "")}`,
    `group: ${yaml(category)}`,
    "---",
    "",
    imports.join("\n"),
    "",
    body.join("\n\n"),
    "",
  ].join("\n");
}

const registry = JSON.parse(
  fs.readFileSync(path.join(ashlarUi, "packages/registry/registry.json"), "utf8"),
) as { items: RegistryItem[] };
const items = registry.items.filter((i) => i.type === "registry:ui" || i.type === "registry:block");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let written = 0;
const missing: string[] = [];
for (const item of items) {
  const file = path.join(docsApp, "content/docs", `${item.name}.ts`);
  if (!fs.existsSync(file)) {
    missing.push(item.name);
    continue;
  }
  const doc = ((await import(pathToFileURL(file).href)) as { default: ComponentDoc }).default;
  fs.writeFileSync(path.join(out, `${item.name}.mdx`), page(item, doc));
  written++;
}

console.log(
  `generate: ${written} component pages from ${path.relative(root, ashlarUi)}` +
    (missing.length ? ` (no docs yet: ${missing.join(", ")})` : ""),
);
