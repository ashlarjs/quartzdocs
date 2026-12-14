import fs from "node:fs";
import path from "node:path";

export type PackageManager = "pnpm" | "npm" | "bun" | "yarn";
export type DeployTarget = "static" | "node" | "cloudflare";

export type ScaffoldOptions = {
  dir: string;
  name: string;
  title: string;
  pm: PackageManager;
  deploy: DeployTarget;
};

export const TEMPLATE_DIR = path.join(import.meta.dirname, "../templates/docs");

const TEXT = /\.(tsx?|mdx?|css|json|html|svg)$|^_gitignore$/;

export function toPackageName(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/^[._]+/, "")
      .replace(/[^a-z0-9-~._]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "quartzdocs-site"
  );
}

export function toTitle(name: string): string {
  return name
    .replace(/^@[^/]+\//, "")
    .replace(/[-_.]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function packageJson(o: ScaffoldOptions): string {
  const pkg: Record<string, unknown> = {
    name: o.name,
    version: "0.0.1",
    private: true,
    type: "module",
    scripts: {
      dev: "vp dev",
      build: "ashlar build",
      preview: "vp preview",
      typecheck: "tsc --noEmit -p .",
      check: "vp check",
    },
    dependencies: {
      "@solidjs/meta": "^2.0.0",
      "@solidjs/router": "2.0.1",
      "@solidjs/web": "^2.0.5",
      ashlarjs: "^0.1.0",
      quartzdocs: "^0.1.0",
      "solid-js": "^2.0.5",
    },
    devDependencies: {
      "@solidjs/vite-plugin": "^3.0.1",
      "@types/node": "^22.0.0",
      "filesystem-routing": "0.5.0",
      typescript: "^7.0.2",
      "vite-plus": "^1.10.0",
      ...(o.deploy === "cloudflare"
        ? { "@cloudflare/vite-plugin": "^2.0.3", cf: "1.0.0" }
        : {}),
    },
  };
  if (o.pm !== "pnpm") {
    pkg.overrides = {
      vite: "npm:@voidzero-dev/vite-plus-core@8.4.2000",
      vitest: "5.1.2",
    };
  }
  return JSON.stringify(pkg, null, 2) + "\n";
}

function viteConfig(o: ScaffoldOptions): string {
  return `import { quartzdocs } from "quartzdocs/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    quartzdocs({
      title: ${JSON.stringify(o.title)},
      description: ${JSON.stringify(`Documentation for ${o.title}.`)},
      links: [
        { title: "Docs", href: "/docs" },
        { title: "AI", href: "/docs/using-with-ai" },
      ],
      groups: [{ title: "Getting started", icon: "book" }],
      ashlar: { deploy: ${JSON.stringify(o.deploy)} },
    }),
  ],
  fmt: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
  lint: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
});
`;
}

function pnpmWorkspace(): string {
  return `# Vite+ replaces vite and vitest in the whole tree with its own core.
overrides:
  vite@*: npm:@voidzero-dev/vite-plus-core@8.4.2000
  vitest@*: 5.1.2
`;
}

function cloudflareConfig(o: ScaffoldOptions): string {
  const workerName = o.name.replace(/^@[^/]+\//, "").replace(/[^a-z0-9-]/g, "-");
  return `import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: ${JSON.stringify(workerName)},
    compatibilityDate: "2026-12-01",
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
`;
}

function copyTemplate(from: string, to: string, title: string, written: string[], root: string) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name === "_gitignore" ? ".gitignore" : entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(target, { recursive: true });
      copyTemplate(source, target, title, written, root);
    } else if (TEXT.test(entry.name)) {
      fs.writeFileSync(target, fs.readFileSync(source, "utf8").replaceAll("__APP_TITLE__", title));
      written.push(path.relative(root, target));
    } else {
      fs.copyFileSync(source, target);
      written.push(path.relative(root, target));
    }
  }
}

export function scaffold(o: ScaffoldOptions): string[] {
  const written: string[] = [];
  fs.mkdirSync(o.dir, { recursive: true });
  const title = o.title.replace(/[{}<>]/g, "");
  copyTemplate(TEMPLATE_DIR, o.dir, title, written, o.dir);

  const write = (file: string, content: string) => {
    fs.writeFileSync(path.join(o.dir, file), content);
    written.push(file);
  };
  write("package.json", packageJson(o));
  write("vite.config.ts", viteConfig(o));
  if (o.pm === "pnpm") write("pnpm-workspace.yaml", pnpmWorkspace());
  if (o.deploy === "cloudflare") write("cloudflare.config.ts", cloudflareConfig(o));
  return written;
}
