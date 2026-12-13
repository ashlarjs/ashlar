import { useNavigate } from "@solidjs/router";
import { onHydrationEnd } from "solid-js";

const RESTORE_KEY = "__ASHLAR_SSG_RESTORE__";

/**
 * Place once inside your `<Router>` root layout.
 *
 * When hydration has fully ended (every boundary, including lazily loaded
 * route chunks — `onSettled` in the root layout fires too early), it:
 * - marks `<html data-ashlar-hydrated>` (handy for tests and tooling), and
 * - moves an SSG page from its build-time URL back to the visitor's real URL
 *   (query string + hash) as a replace navigation without scrolling.
 */
export function AshlarRuntime() {
  if (typeof window === "undefined") return null;
  const navigate = useNavigate();
  onHydrationEnd(() => {
    document.documentElement.setAttribute("data-ashlar-hydrated", "");
    const w = window as unknown as Record<string, unknown>;
    const restore = w[RESTORE_KEY];
    if (typeof restore !== "string") return;
    delete w[RESTORE_KEY];
    navigate(restore, { replace: true, scroll: false });
  });
  return null;
}
