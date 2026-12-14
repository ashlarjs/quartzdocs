# quartzdocs

Documentation sites on [AshlarJS](https://js.ashlarui.com) and Solid 2, styled with [AshlarUI](https://ashlarui.com).

- File-based MDX docs with sidebar navigation, table of contents, and instant search
- Built-in LLM/AI support: `/llms.txt`, `/llms-full.txt`, per-page `.md` twins, and **Copy page** (Markdown, ChatGPT, Claude)
- Light/dark theme switcher, palette presets, and code highlighting via Shiki

## Install

```bash
pnpm add ashlarjs quartzdocs
```

## Usage

```ts
// vite.config.ts
import { quartzdocs } from "quartzdocs/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    quartzdocs({
      title: "My Docs",
      description: "Documentation built with Quartzdocs.",
    }),
  ],
});
```
