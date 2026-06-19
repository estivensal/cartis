import { defineConfig } from "tsup";
import { copyFileSync } from "node:fs";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    headless: "src/headless/index.ts",
    datagrid: "src/datagrid/index.ts",
    charts: "src/charts/index.ts",
    virtual: "src/virtual/index.ts",
  },
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2020",
  external: ["react", "react-dom", "react/jsx-runtime", "@cartis/core", "@cartis/core/chart"],
  // Ship the design-token stylesheet verbatim (not bundled/hashed).
  onSuccess: async () => {
    copyFileSync("src/styles.css", "dist/styles.css");
  },
});
