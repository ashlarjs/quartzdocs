#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import * as p from "@clack/prompts";
import {
  scaffold,
  toPackageName,
  toTitle,
  type DeployTarget,
  type PackageManager,
} from "./scaffold.ts";

function detectPm(): PackageManager {
  const ua = process.env.npm_config_user_agent ?? "";
  if (ua.startsWith("pnpm")) return "pnpm";
  if (ua.startsWith("bun")) return "bun";
  if (ua.startsWith("yarn")) return "yarn";
  if (ua.startsWith("npm")) return "npm";
  return "pnpm";
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      pm: { type: "string" },
      deploy: { type: "string" },
      title: { type: "string" },
      yes: { type: "boolean", short: "y", default: false },
      install: { type: "boolean", default: true },
      "no-install": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    console.log(`Usage: create-quartzdocs [dir] [options]

Options:
  --pm <pnpm|npm|bun|yarn>          Package manager (default: detected)
  --deploy <static|node|cloudflare> Deploy target (default: static)
  --title <title>                   Site title
  -y, --yes                         Accept defaults without prompting
  --no-install                      Skip dependency installation
  -h, --help                        Show help`);
    return;
  }

  p.intro("create-quartzdocs");

  let targetDir = positionals[0];
  if (!targetDir) {
    if (values.yes) {
      targetDir = "my-docs";
    } else {
      const res = await p.text({
        message: "Where should we create your docs site?",
        placeholder: "my-docs",
        defaultValue: "my-docs",
      });
      if (p.isCancel(res)) {
        p.cancel("Cancelled.");
        process.exit(1);
      }
      targetDir = res;
    }
  }

  const dir = path.resolve(process.cwd(), targetDir);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length > 0) {
    p.cancel(`Directory ${targetDir} is not empty.`);
    process.exit(1);
  }

  const name = toPackageName(path.basename(dir));
  const title = values.title || toTitle(name);

  let deploy = values.deploy as DeployTarget | undefined;
  if (!deploy) {
    if (values.yes) {
      deploy = "static";
    } else {
      const res = await p.select({
        message: "Deploy target",
        options: [
          { value: "static", label: "Static", hint: "plain HTML + assets (default)" },
          { value: "cloudflare", label: "Cloudflare Workers", hint: "static assets Worker" },
          { value: "node", label: "Node server", hint: "SSR + static" },
        ],
      });
      if (p.isCancel(res)) {
        p.cancel("Cancelled.");
        process.exit(1);
      }
      deploy = res as DeployTarget;
    }
  }

  const pm = (values.pm as PackageManager | undefined) ?? detectPm();
  const shouldInstall = values.install && !values["no-install"];

  const files = scaffold({ dir, name, title, pm, deploy });
  p.log.success(`Created ${files.length} files in ${targetDir}`);

  if (shouldInstall) {
    const s = p.spinner();
    s.start(`Installing dependencies with ${pm}...`);
    const r = spawnSync(pm, ["install"], {
      cwd: dir,
      stdio: "ignore",
      shell: process.platform === "win32",
    });
    if (r.status === 0) s.stop("Dependencies installed");
    else s.stop(`Install exited with code ${r.status}; run \`${pm} install\` manually.`);
  }

  const runCmd = pm === "npm" ? "npm run" : pm;
  p.outro(
    `Next steps:\n  cd ${targetDir}\n  ${shouldInstall ? "" : `${pm} install\n  `}${runCmd} dev`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
