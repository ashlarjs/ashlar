import { defineConfig } from "cf/config";

// The playground on Cloudflare, two ways (pick with ASHLAR_DEPLOY, as `ashlar build` does):
// - cloudflare: one Worker. Prerendered pages and client assets are static
//   assets; everything else (SSR fallbacks, redirects, 404s) runs the Solid handler.
// - static: an assets-only Worker serving dist/client (`cf deploy dist/client`),
//   with 404.html for misses and `_redirects` for redirects.
const isStatic = process.env.ASHLAR_DEPLOY === "static";

export default defineConfig({
  worker: {
    name: "ashlarjs-playground",
    compatibilityDate: "2026-12-01",
    workersDev: true,
    previewUrls: false,
    ...(isStatic
      ? {
          // Routes have no trailing slash; serve `docs/x/index.html` at `/docs/x`.
          assets: { htmlHandling: "drop-trailing-slash", notFoundHandling: "404-page" },
        }
      : {
          // Solid's server runtime needs AsyncLocalStorage (on by default from 2026-08-04).
          compatibilityFlags: ["nodejs_compat"],
          entrypoint: "virtual:solid-ssr-handler",
          assets: { htmlHandling: "drop-trailing-slash", notFoundHandling: "none" },
        }),
  },
});
