import { defineConfig } from "vite-plus";

export default defineConfig({
  // src/ui and styles/ashlar-ui are AshlarUI's code, copied by scripts/sync-ashlar-ui.mjs.
  fmt: { ignorePatterns: ["src/ui/**", "styles/ashlar-ui/**"] },
  lint: { ignorePatterns: ["src/ui/**", "styles/ashlar-ui/**"] },
});
