export type DeployTarget = "node" | "cloudflare";

/** Set by `ashlar build` while it scans routes in Node; host plugins stay out of that pass. */
export const SCAN_ENV = "ASHLAR_SCAN";

export function resolveDeployTarget(option: DeployTarget | undefined): DeployTarget {
  const fromEnv = process.env.ASHLAR_DEPLOY;
  if (fromEnv && fromEnv !== "node" && fromEnv !== "cloudflare") {
    throw new Error(`[ashlar] ASHLAR_DEPLOY must be "node" or "cloudflare", got "${fromEnv}".`);
  }
  return (fromEnv as DeployTarget | undefined) ?? option ?? "node";
}
