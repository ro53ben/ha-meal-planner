import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  build: {
    outDir: resolve(__dirname, "../custom_components/meal_planner/frontend"),
    emptyOutDir: true,
    lib: {
      entry: resolve(__dirname, "src/meal-planner-panel.ts"),
      formats: ["es"],
      fileName: () => "meal-planner-panel.js",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
    minify: "esbuild",
    target: "es2022",
  },
});
