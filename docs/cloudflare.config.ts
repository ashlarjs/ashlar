import { defineConfig } from "cf/config";

// The documentation site, served as static files from a Worker. .github/workflows/docs.yml
// builds it on every push to main and deploys dist/client with the cf CLI.
export default defineConfig({
  worker: {
    name: "ashlarjs-docs",
    compatibilityDate: "2026-12-01",
    assets: {
      // Pages are written as <path>/index.html and linked without a trailing slash.
      htmlHandling: "drop-trailing-slash",
      // dist/client/404.html, rendered from [...404].tsx.
      notFoundHandling: "404-page",
    },
    // On AshlarUI's domain until AshlarJS gets its own.
    domains: ["js.ashlarui.com"],
    workersDev: false,
  },
});
