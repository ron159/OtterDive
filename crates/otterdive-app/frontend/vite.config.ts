import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  clearScreen: false,
  server: {
    host: "127.0.0.1",
    port: 1420,
    strictPort: true,
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2200,
    modulePreload: false,
    rollupOptions: {
      output: {
        // Keep shared dependencies (notably DOMPurify) out of the diagram chunks.
        // Plain text and Markdown without diagrams should not fetch the renderers.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          const path = id.replaceAll("\\", "/");
          if (path.includes("/node_modules/mermaid/") || path.includes("/node_modules/@mermaid-js/")) return "mermaid";
          if (path.includes("/node_modules/vega-") || path.includes("/node_modules/vega/")) return "vega";
        },
      },
    },
  },
});
