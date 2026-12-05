import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";

/** Builds the extension worker or options page as a self-contained browser script. */
export default defineConfig(({ mode }) => {
  // Build each entry separately so both bundles remain classic, self-contained scripts.
  const entry = mode === "extension-worker" ? "index" : "options";

  return {
    publicDir: false,
    build: {
      target: "es2015",
      outDir: "src/gen",
      emptyOutDir: entry === "index",
      lib: {
        entry: fileURLToPath(new URL(`./src/self/ts/${entry}.ts`, import.meta.url)),
        name: entry === "index" ? "ReplaceUrlWorker" : "ReplaceUrlOptions",
        formats: ["iife"],
        fileName: () => `${entry}.bundle.js`,
      },
    },
  };
});
