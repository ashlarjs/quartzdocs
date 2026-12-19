// Copy the AshlarUI components Quartzdocs uses, and everything they import, from
// an AshlarUI checkout into packages/quartzdocs/src/ui — the way an app adds
// AshlarUI components from the registry. Tokens and styles go to
// packages/quartzdocs/styles/ashlar-ui. The source commit is recorded in
// src/ui/source.json; the copies are not edited by hand.
//
//   node scripts/sync-ashlar-ui.mjs                (ASHLAR_UI_DIR, default ../sidebar-index/ashlar-ui)

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const source = path.resolve(
  process.env.ASHLAR_UI_DIR ?? path.join(root, "../sidebar-index/ashlar-ui"),
);
const uiSrc = path.join(source, "packages/ui/src");
const coreSrc = path.join(source, "packages/core/src");
const tokens = path.join(source, "packages/tokens/styles");
const outUi = path.join(root, "packages/quartzdocs/src/ui");
const outStyles = path.join(root, "packages/quartzdocs/styles/ashlar-ui");

/** What the docs UI uses directly; their imports come along. */
const ENTRIES = [
  "components/accent-picker.tsx",
  "components/badge.tsx",
  "components/breadcrumb.tsx",
  "components/button.tsx",
  "components/code-block.tsx",
  "components/collapsible.tsx",
  "components/command.tsx",
  "components/command-copy.tsx",
  "components/drawer.tsx",
  "components/floating-outline.tsx",
  "components/kbd.tsx",
  // Translations of the components' built-in words, re-exported for DocsLayout `messages`.
  "components/locales/ja.ts",
  "components/locales/zh-hans.ts",
  "components/locales/zh-hant.ts",
  "components/loading/classic-v2.tsx",
  "components/menu.tsx",
  "components/outline.tsx",
  "components/popover.tsx",
  "components/scroll-area.tsx",
  "components/search-button.tsx",
  "components/search-field.tsx",
  "components/segmented-control.tsx",
  "components/separator.tsx",
  "components/tabs.tsx",
  "components/tooltip.tsx",
  "icons/index.tsx",
  "lib/focus-modality.ts",
];
const STYLES = [
  "globals.css",
  "strict-tokens.css",
  "typeset.css",
  "motion.css",
  "loading.css",
  "theme-accents.css",
];

if (!fs.existsSync(uiSrc)) {
  console.error(`No AshlarUI checkout at ${source}. Set ASHLAR_UI_DIR.`);
  process.exit(1);
}

const IMPORT = /(?:from|import)\s*\(?\s*"([^"]+)"/g;
const resolveLocal = (fromFile, spec) => {
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const candidate of [base, `${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`])
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  throw new Error(`Cannot resolve ${spec} from ${fromFile}`);
};

const files = new Map(); // absolute source path -> path relative to src/ui
const packages = new Set();
const queue = ENTRIES.map((e) => path.join(uiSrc, e));
while (queue.length) {
  const file = queue.pop();
  if (files.has(file)) continue;
  const rel = file.startsWith(coreSrc)
    ? path.join("core", path.relative(coreSrc, file))
    : path.relative(uiSrc, file);
  files.set(file, rel);
  for (const [, spec] of fs.readFileSync(file, "utf8").matchAll(IMPORT)) {
    if (spec.startsWith(".")) queue.push(resolveLocal(file, spec));
    else if (spec.startsWith("@ashlar-ui/core/")) queue.push(resolveLocal(path.join(coreSrc, "x"), `./${spec.slice(16)}`));
    else if (spec.startsWith("@ashlar-ui/")) throw new Error(`${file} imports ${spec}`);
    else packages.add(spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);
  }
}

fs.rmSync(outUi, { recursive: true, force: true });
for (const [file, rel] of files) {
  const target = path.join(outUi, rel);
  let code = fs.readFileSync(file, "utf8");
  // @ashlar-ui/core/x → a relative import of the copied core module.
  code = code.replace(/"@ashlar-ui\/core\/([^"]+)"/g, (_, name) => {
    let to = path.relative(path.dirname(target), path.join(outUi, "core", name));
    if (!to.startsWith(".")) to = `./${to}`;
    return JSON.stringify(to.split(path.sep).join("/"));
  });
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, code);
}

fs.rmSync(outStyles, { recursive: true, force: true });
fs.mkdirSync(outStyles, { recursive: true });
for (const name of STYLES) fs.copyFileSync(path.join(tokens, name), path.join(outStyles, name));

const git = (...args) => execFileSync("git", ["-C", source, ...args], { encoding: "utf8" }).trim();
const uiPkg = JSON.parse(fs.readFileSync(path.join(source, "packages/ui/package.json"), "utf8"));
const tokensPkg = JSON.parse(fs.readFileSync(path.join(source, "packages/tokens/package.json"), "utf8"));
const versions = { ...tokensPkg.dependencies, ...uiPkg.dependencies, ...uiPkg.peerDependencies };
const dependencies = Object.fromEntries(
  [...packages, "tw-animate-css"]
    .filter((p) => !["solid-js", "@solidjs/web"].includes(p))
    .sort()
    .map((p) => [p, versions[p] ?? "*"]),
);
fs.writeFileSync(
  path.join(outUi, "source.json"),
  JSON.stringify(
    {
      note: "Copied from AshlarUI by scripts/sync-ashlar-ui.mjs. Do not edit; sync instead.",
      branch: git("branch", "--show-current"),
      commit: git("rev-parse", "--short", "HEAD"),
      date: git("log", "-1", "--format=%cs"),
      files: [...files.values()].sort(),
      styles: STYLES,
      dependencies,
    },
    null,
    2,
  ) + "\n",
);
console.log(`Copied ${files.size} files and ${STYLES.length} stylesheets from ${git("rev-parse", "--short", "HEAD")}.`);
console.log("npm dependencies:", dependencies);
