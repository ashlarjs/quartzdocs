#!/usr/bin/env node
// Thin CLI wrapper delegating to ashlarjs so Quartzdocs sites do not need to declare ashlarjs separately.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ashlarjs does not export its package.json: find it from an entry it does export.
const entry = fileURLToPath(import.meta.resolve("ashlarjs/vite"));
const ashlarPkgPath = path.join(path.dirname(entry), "../package.json");
const ashlarPkg = JSON.parse(readFileSync(ashlarPkgPath, "utf8")) as {
  bin?: string | Record<string, string>;
};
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
