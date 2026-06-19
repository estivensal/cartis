import { defineConfig } from "vitest/config";
import path from "node:path";

// Run React component/hook tests in jsdom, resolving @cartis/core to its SOURCE so
// tests exercise the current code (not a stale built dist).
export default defineConfig({
  resolve: {
    alias: {
      "@cartis/core/chart": path.resolve(__dirname, "../core/src/chart/index.ts"),
      "@cartis/core": path.resolve(__dirname, "../core/src/index.ts"),
    },
  },
  test: {
    environment: "jsdom",
    // Enable globals so @testing-library/react auto-registers afterEach(cleanup),
    // unmounting between tests (otherwise renders accumulate in the same jsdom).
    globals: true,
  },
});
