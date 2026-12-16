import { defineConfig } from "vite-plus";

export default defineConfig({
  // Templates are written into new sites as they are, not checked as part of this package.
  fmt: { ignorePatterns: ["templates/**"] },
  lint: { ignorePatterns: ["templates/**"] },
});
