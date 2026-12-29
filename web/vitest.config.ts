import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@shared": here("./shared"), "@": here("./src") } },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 20_000 },
});
