/**
 * Cloudflare `cf` CLI configuration (replaces legacy wrangler.toml / wrangler.jsonc).
 * Deploy with: `cf deploy` (or `cf dev --mode uat`)
 */
export default {
  name: "ashlarjs-docs-uat",
  compatibilityDate: "2026-12-01",
  assets: {
    directory: "./dist",
    notFoundHandling: "404-page",
  },
};
