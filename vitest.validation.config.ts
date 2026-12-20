import { defineConfig } from "vitest/config";
import path from "node:path";

// Real-data validation (needs datasets on disk; see docs/validation/). Not part of `npm test`.
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { include: ["validation/**/*.validation.ts"], environment: "node" },
});
