import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: {
    alias: {
      "@": process.cwd() + "/src",
      "server-only": process.cwd() + "/tests/server.ts",
    },
  },
});
