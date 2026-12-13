// Browser check of the built site (pnpm build first): hydration, client
// navigation, live AshlarUI demos, search, the Markdown files and 404.
//
//   node scripts/e2e.mjs            serves dist/client on :5350

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
const dir = path.resolve(import.meta.dirname, "../dist/client");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
};
const server = http
  .createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    for (const f of [p, p + ".html", path.join(p, "index.html")]) {
      const file = path.join(dir, f);
      if (fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, {
          "content-type": types[path.extname(file)] ?? "application/octet-stream",
        });
        return res.end(fs.readFileSync(file));
      }
    }
    res.writeHead(404, { "content-type": "text/html" });
    res.end(fs.readFileSync(path.join(dir, "404.html")));
  })
  .listen(5350);
const base = "http://localhost:5350";
let failed = 0;
const check = (label, ok, detail = "") => {
  console.log((ok ? "PASS" : "FAIL") + "  " + label + (detail ? "  (" + detail + ")" : ""));
  if (!ok) failed++;
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  permissions: ["clipboard-read", "clipboard-write"],
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on(
  "console",
  (m) => m.type() === "error" && !m.text().includes("404") && errors.push(m.text()),
);

const home = await (await fetch(base + "/")).text();
check("home is prerendered", home.includes("Solid 2 components for dense"));

const raw = await (await fetch(base + "/docs/badge")).text();
check(
  "component page prerenders its demo",
  raw.includes(">Cone King<") && raw.includes(">Badge</h1>"),
);
check("example code is highlighted", raw.includes('class="shiki'));

await page.goto(base + "/docs/segmented-control", { waitUntil: "networkidle" });
check("component h1", (await page.textContent("main h1")) === "Segmented Control");
const radios = page.locator("[data-slot=preview] [role=radio]");
const second = radios.nth(1);
await second.click();
check("live demo is interactive", (await second.getAttribute("aria-checked")) === "true");

await page.evaluate(() => (window.__marker = 1));
await page.click("aside a[href='/docs/badge']");
await page.waitForFunction(() => document.querySelector("main h1")?.textContent === "Badge");
check("sidebar navigates on the client", await page.evaluate(() => window.__marker === 1));
check("title tag", (await page.title()) === "Badge · AshlarUI", await page.title());

await page.goto(base + "/docs/tree-view", { waitUntil: "networkidle" });
await page.waitForSelector("[data-slot=preview] [role=tree]", { timeout: 10000 }).catch(() => {});
check(
  "browser-only demo renders after hydration",
  (await page.locator("[data-slot=preview] [role=tree]").count()) > 0,
);

await page.goto(base + "/docs/theming", { waitUntil: "networkidle" });
await page.click("[data-slot=accent-picker] [data-accent=blue]");
check(
  "accent picker sets data-accent",
  (await page.getAttribute("html", "data-accent")) === "blue",
);
check("swatches drawn", (await page.locator("[data-slot=swatches] code").count()) > 40);

await page.goto(base + "/docs/motion", { waitUntil: "networkidle" });
check(
  "motion patterns demo renders",
  (await page.locator("[data-slot=motion-patterns] *").count()) > 3,
);

await page.keyboard.press("Meta+k");
await page.waitForSelector("[role=dialog] input");
await page.waitForTimeout(200);
await page.keyboard.type("date picker");
await page.waitForTimeout(200);
await page.keyboard.press("Enter");
await page.waitForURL("**/docs/date-picker");
check("search opens a component", (await page.textContent("main h1")) === "Date Picker");

for (const [u, type] of [
  ["/docs/badge.md", "text/markdown"],
  ["/llms.txt", "text/plain"],
]) {
  const r = await fetch(base + u);
  check(u + " served", r.status === 200 && (r.headers.get("content-type") ?? "").startsWith(type));
}
const llms = await (await fetch(base + "/llms.txt")).text();
check("llms.txt lists the components", llms.includes("[Tree View]") && llms.includes("## Charts"));
const nf = await page.goto(base + "/nope");
check("404 page", nf.status() === 404 && (await page.textContent("main h1")) === "Not found");
check("no console errors", errors.length === 0, errors.slice(0, 3).join(" / "));
await browser.close();
server.close();
console.log(failed ? failed + " failed" : "All passed");
process.exit(failed ? 1 : 0);
