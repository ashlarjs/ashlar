export type DeployTarget = "node" | "static" | "cloudflare";

const TARGETS: readonly string[] = ["node", "static", "cloudflare"];

/** Set by `ashlar build` while it scans routes in Node; host plugins stay out of that pass. */
export const SCAN_ENV = "ASHLAR_SCAN";

export function resolveDeployTarget(option: DeployTarget | undefined): DeployTarget {
  const fromEnv = process.env.ASHLAR_DEPLOY;
  if (fromEnv && !TARGETS.includes(fromEnv)) {
    throw new Error(
      `[ashlar] ASHLAR_DEPLOY must be one of ${TARGETS.join(", ")}; got "${fromEnv}".`,
    );
  }
  return (fromEnv as DeployTarget | undefined) ?? option ?? "node";
}
