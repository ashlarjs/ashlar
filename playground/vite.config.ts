import path from "node:path";
import { defineConfig } from "vite-plus";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { ashlar } from "ashlarjs/vite";

const ashlarPackages = path.resolve(import.meta.dirname, "../../sidebar-index/ashlar-ui/packages");

export default defineConfig({
  plugins: [
    ashlar({ routesDir: "app/routes" }),
    solid({ extensions: [".tsx", ".mdx"] }),
    tailwindcss(),
  ],
  resolve: {
    dedupe: ["solid-js", "@solidjs/web"],
    alias: {
      "@ashlar-ui/tokens": path.join(ashlarPackages, "tokens"),
      "@ashlar-ui/core": path.join(ashlarPackages, "core/src"),
      "@ashlar-ui/ui": path.join(ashlarPackages, "ui/src"),
    },
  },
  server: {
    fs: {
      allow: [path.resolve(import.meta.dirname, ".."), ashlarPackages],
    },
  },
});
