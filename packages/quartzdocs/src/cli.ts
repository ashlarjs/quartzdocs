#!/usr/bin/env node
// Thin CLI wrapper delegating to ashlarjs so Quartzdocs sites do not need to declare ashlarjs separately.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const ashlarPkgPath = require.resolve("ashlarjs/package.json");
const ashlarPkg = require(ashlarPkgPath) as { bin?: string | Record<string, string> };
const binRel = typeof ashlarPkg.bin === "string" ? ashlarPkg.bin : ashlarPkg.bin?.ashlar;
if (!binRel) {
  console.error("quartzdocs: could not locate ashlar CLI binary");
  process.exit(1);
}
const binPath = path.resolve(path.dirname(ashlarPkgPath), binRel);
const res = spawnSync(process.execPath, [binPath, ...process.argv.slice(2)], {
  stdio: "inherit",
});
process.exit(res.status ?? 1);
