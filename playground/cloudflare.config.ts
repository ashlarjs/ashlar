import { defineConfig } from "cf/config";

// The playground as one Worker: prerendered pages and client assets are served
// as static assets; everything else (SSR fallbacks, 404s) runs the Solid handler.
export default defineConfig({
  worker: {
    name: "ashlarjs-playground",
    compatibilityDate: "2026-12-01",
    // Solid's server runtime needs AsyncLocalStorage (on by default from 2026-08-04).
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "virtual:solid-ssr-handler",
    // Routes have no trailing slash; serve `docs/x/index.html` at `/docs/x`.
    assets: { htmlHandling: "drop-trailing-slash", notFoundHandling: "none" },
    workersDev: true,
    previewUrls: false,
  },
});
