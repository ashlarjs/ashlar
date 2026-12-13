import { defineConfig } from "vite-plus";

export default defineConfig({
  // Templates are formatted as a new app formats them (checked by scripts/smoke.ts).
  fmt: { ignorePatterns: ["templates/**"] },
  lint: { ignorePatterns: ["templates/**"] },
});
