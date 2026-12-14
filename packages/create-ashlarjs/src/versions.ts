// Dependency ranges written into new apps. Keep them in step with the ashlarjs
// workspace: `node scripts/smoke.ts` checks them against packages/ashlarjs.

export const DEPENDENCIES = {
  "@solidjs/meta": "^2.0.0",
  "@solidjs/router": "2.0.1",
  "@solidjs/web": "^2.0.5",
  // The server build imports filesystem-routing/api at runtime.
  "filesystem-routing": "0.5.0",
  "solid-js": "^2.0.5",
};

export const DEV_DEPENDENCIES = {
  "@solidjs/vite-plugin": "^3.0.1",
  "@types/node": "^22.0.0",
  typescript: "^7.0.2",
  "vite-plus": "^1.10.0",
};

export const CLOUDFLARE_DEV_DEPENDENCIES = {
  "@cloudflare/vite-plugin": "^2.0.3",
  cf: "1.0.0",
};

/**
 * Vite+ replaces `vite` (and `vitest`) everywhere in the tree with its own
 * core, so plugins that depend on `vite` share one instance with `vp`.
 */
export const TOOLCHAIN_OVERRIDES = {
  vite: "npm:@voidzero-dev/vite-plus-core@8.4.2000",
  vitest: "5.1.2",
};
