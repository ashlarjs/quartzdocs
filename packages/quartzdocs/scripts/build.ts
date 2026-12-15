// Builds the publishable package into dist/. Local `link:` and `workspace:`
// installs use the TypeScript source (see `exports`); `pnpm pack` swaps in
// `publishConfig`, which points at this output, because Node will not strip
// types from files inside node_modules.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { transform } from "@solidjs/compiler";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");

fs.rmSync(dist, { recursive: true, force: true });
const tsc = spawnSync("tsc", ["-p", "tsconfig.build.json"], {
  cwd: root,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

/** Entries that render JSX; everything they import goes into the compiled trees. */
const SOLID_ENTRIES = ["index.js", "mdx.jsx"];
const RELATIVE_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.\.?\/[^"']+)\2/g;

function resolveDist(fromFile: string, spec: string): string | null {
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), spec));
  for (const candidate of [
    base,
    `${base}.js`,
    `${base}.jsx`,
    `${base}/index.js`,
    `${base}/index.jsx`,
  ]) {
    const full = path.join(dist, candidate);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) return candidate;
  }
  return null;
}

function closure(entries: string[]): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    const full = path.join(dist, file);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return;
    seen.add(file);
    const code = fs.readFileSync(full, "utf8");
    for (const [, , , spec] of code.matchAll(RELATIVE_IMPORT)) {
      const next = resolveDist(file, spec!);
      if (next) visit(next);
    }
  };
  entries.forEach(visit);
  return [...seen].sort();
}

const files = closure(SOLID_ENTRIES);
for (const [variant, generate] of [
  ["server", "ssr"],
  ["browser", "dom"],
] as const) {
  for (const file of files) {
    let code = fs.readFileSync(path.join(dist, file), "utf8");
    if (file.endsWith(".jsx")) {
      code = transform(code, {
        filename: file,
        generate,
        hydratable: true,
        moduleName: "@solidjs/web",
      }).code;
    }
    code = code
      .replace(RELATIVE_IMPORT, (_, lead, quote, spec: string) => {
        const resolved = resolveDist(file, spec);
        if (resolved) {
          let rel = path.posix
            .relative(path.posix.dirname(file), resolved)
            .replace(/\.jsx$/, ".js");
          if (!rel.startsWith(".")) rel = `./${rel}`;
          return `${lead}${quote}${rel}${quote}`;
        }
        return `${lead}${quote}${spec.replace(/\.jsx$/, ".js")}${quote}`;
      })
      .replace(/\n\/\/# sourceMappingURL=.*$/, "\n");
    const out = path.join(dist, variant, file.replace(/\.jsx$/, ".js"));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, code);
  }
}

// Copy JSON data files referenced by src/palettes.ts.
const palettesSrc = path.join(root, "src/ui/palettes.json");
if (fs.existsSync(palettesSrc)) {
  for (const sub of ["ui/palettes.json", "server/ui/palettes.json", "browser/ui/palettes.json"]) {
    const dest = path.join(dist, sub);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(palettesSrc, dest);
  }
}

console.log(`quartzdocs: built dist/ (${files.length} modules in dist/server and dist/browser)`);
