export type DeployTarget = "node" | "bun" | "static" | "cloudflare";

const TARGETS: readonly string[] = ["node", "bun", "static", "cloudflare"];

/** Set by `ashlar build` while it scans routes in Node; host plugins stay out of that pass. */
export const SCAN_ENV = "ASHLAR_SCAN";

/**
 * Targets where AshlarJS's own server answers every request from `dist/`:
 * it serves prerendered pages and redirects itself, so no `_redirects` or
 * `_headers` files are written.
 */
export function isServerTarget(deploy: DeployTarget): deploy is "node" | "bun" {
  return deploy === "node" || deploy === "bun";
}

export function resolveDeployTarget(option: DeployTarget | undefined): DeployTarget {
  const fromEnv = process.env.ASHLAR_DEPLOY;
  if (fromEnv && !TARGETS.includes(fromEnv)) {
    throw new Error(
      `[ashlar] ASHLAR_DEPLOY must be one of ${TARGETS.join(", ")}; got "${fromEnv}".`,
    );
  }
  return (fromEnv as DeployTarget | undefined) ?? option ?? "node";
}
