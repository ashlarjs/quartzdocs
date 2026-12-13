import path from "node:path";
import { quartzdocs } from "quartzdocs/vite";
import { defineConfig } from "vite-plus";

// AshlarUI's own checkout: the live demos come from its examples, and they import its packages.
const ashlarUi = path.resolve(
  process.env.ASHLAR_UI_DIR ?? path.join(import.meta.dirname, "../../../sidebar-index/ashlar-ui"),
);

const mark = `<svg viewBox="0 0 32 32" fill="currentColor"><path d="M10.75 2h10.5l3 8H7.75Z"/><path d="M7 12h8.5l-3 8H4Z"/><path d="M18 12h7l3 8H15Z"/><path d="M3.25 22h25.5l3 8h-9.5l-1.125-3H10.875L9.75 30H.25Z"/></svg>`;

export default defineConfig({
  plugins: [
    quartzdocs({
      title: "AshlarUI",
      description: "Solid 2 components for dense, desktop-first apps.",
      siteUrl: "https://ashlarui.com",
      logo: mark,
      links: [
        { title: "Docs", href: "/docs" },
        { title: "Components", href: "/docs/button" },
      ],
      groups: [
        { title: "Getting started", icon: "book" },
        { title: "Foundations", icon: "sliders" },
        { title: "Forms", icon: "type" },
        { title: "Overlays", icon: "panel" },
        { title: "Display", icon: "grid" },
        { title: "Navigation", icon: "navigation" },
        { title: "Text", icon: "file" },
        { title: "Motion", icon: "play" },
        { title: "Effects", icon: "sparkles" },
        { title: "Data", icon: "table" },
        { title: "Charts", icon: "chart" },
        { title: "Agents", icon: "bot" },
        { title: "Blocks", icon: "box" },
      ],
      ashlar: { deploy: "static" },
    }),
  ],
  resolve: {
    alias: {
      "@ashlar-ui-examples": path.join(ashlarUi, "apps/docs/registry/examples"),
      "@ashlar-ui-docs": path.join(ashlarUi, "apps/docs"),
    },
  },
  server: { fs: { allow: [path.resolve(import.meta.dirname, "../.."), ashlarUi] } },
  build: { target: "esnext" },
  // Generated on every dev and build run.
  fmt: { ignorePatterns: ["file-routes.d.ts", "dist/**", "src/routes/docs/(components)/**"] },
  lint: { ignorePatterns: ["file-routes.d.ts", "dist/**", "src/routes/docs/(components)/**"] },
});
