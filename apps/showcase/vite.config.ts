import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// When CARTIS_DEV=src, resolve the workspace packages to their SOURCE for instant
// HMR across packages with no build step. Published `exports` still point at
// dist, so this aliasing only affects local development.
const devSrc = process.env.CARTIS_DEV === "src";
const pkg = (...p: string[]) => path.resolve(__dirname, "../../packages", ...p);

export default defineConfig(({ command }) => ({
  // Project Pages serve under https://<user>.github.io/cartis/, so production
  // assets need the repo-name prefix. Local dev (`vite`) stays at root.
  base: command === "build" ? "/cartis/" : "/",
  plugins: [react()],
  resolve: {
    alias: devSrc
      ? {
          "@cartis/react/styles.css": pkg("react/src/styles.css"),
          "@cartis/react/headless": pkg("react/src/headless/index.ts"),
          "@cartis/react/datagrid": pkg("react/src/datagrid/index.ts"),
          "@cartis/react/charts": pkg("react/src/charts/index.ts"),
          "@cartis/react/virtual": pkg("react/src/virtual/index.ts"),
          "@cartis/react": pkg("react/src/index.ts"),
          "@cartis/core/chart": pkg("core/src/chart/index.ts"),
          "@cartis/core": pkg("core/src/index.ts"),
        }
      : {},
  },
}));
