import mdx from "@mdx-js/rollup";
import solid from "@solidjs/vite-plugin";
import { fileRoutes } from "filesystem-routing/vite";
import { defineConfig } from "vite";

// POC: official Solid 2 stack (start mode + filesystem-routing + @solidjs/router 2)
// with AshlarJS concerns layered on top (.mdx routes, multi-page SSG prerender).
export default defineConfig({
  plugins: [
    { enforce: "pre", ...mdx({ jsxImportSource: "@solidjs/web", jsx: true, providerImportSource: "/src/mdx-components.tsx" }) },
    solid({
      start: { clientSetup: "./src/client-setup.ts" },
      ssr: true,
      extensions: [".jsx", ".tsx", ".mdx"],
    }),
    fileRoutes({ types: true, extensions: ["tsx", "mdx"] }),
  ],
  build: { target: "esnext" },
});
