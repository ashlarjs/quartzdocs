import { quartzdocs } from "quartzdocs/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    quartzdocs({
      title: "Quartzdocs",
      description: "Documentation sites on AshlarJS, with AshlarUI.",
      siteUrl: "https://quartzdocs.dev",
      links: [
        { title: "Docs", href: "/docs" },
        { title: "Reference", href: "/docs/reference/configuration" },
      ],
      groups: [
        { title: "Getting started", icon: "book" },
        { title: "Writing", icon: "type" },
        { title: "Reference", icon: "code" },
      ],
      palette: "cashmere-sand",
      layout: "centered",
      ashlar: { deploy: "static" },
    }),
  ],
  // file-routes.d.ts is generated on every dev and build run.
  fmt: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
  lint: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
});
