import { useNavigate } from "@solidjs/router";
import { isServer } from "@solidjs/web";
import { createEffect, onHydrationEnd } from "solid-js";
import { adoptSavedLocale, useLocale } from "./i18n.tsx";
import { registerPwa } from "./pwa.tsx";

const RESTORE_KEY = "__ASHLAR_SSG_RESTORE__";
/** Set by the service worker on the `offlineFallback` page it serves at another page's URL. */
const OFFLINE_ATTR = "data-ashlar-offline";

/**
 * Place once inside your `<Router>` root layout.
 *
 * When hydration has fully ended (every boundary, including lazily loaded
 * route chunks — `onSettled` in the root layout fires too early), it:
 * - marks `<html data-ashlar-hydrated>` (handy for tests and tooling), and
 * - moves an SSG page from its build-time URL back to the visitor's real URL
 *   (query string + hash) as a replace navigation without scrolling.
 * It also keeps `<html lang>` in sync across client navigations (i18n), and with the `cookie`
 * or `localStorage` strategy switches to the reader's saved language once hydration ends.
 *
 * The component creates the same reactive graph on server and client (no
 * early return on the server): extra client-only computations would shift
 * hydration ids and break lazy route hydration.
 */
export function AshlarRuntime() {
  const navigate = useNavigate();
  const locale = useLocale();
  createEffect(locale, (value) => {
    if (!isServer && value) document.documentElement.lang = value;
  });
  if (!isServer) {
    // Registers a callback only; creates no reactive node.
    onHydrationEnd(() => {
      document.documentElement.setAttribute("data-ashlar-hydrated", "");
      adoptSavedLocale();
      void registerPwa();
      const w = window as unknown as Record<string, unknown>;
      const restore = w[RESTORE_KEY];
      if (typeof restore !== "string") return;
      delete w[RESTORE_KEY];
      // Offline, the page at the real URL cannot load: keep the fallback on screen and only put the
      // address back, so a reload tries that page again.
      if (document.documentElement.hasAttribute(OFFLINE_ATTR)) {
        history.replaceState(history.state, "", restore);
        return;
      }
      navigate(restore, { replace: true, scroll: false });
    });
  }
  return null;
}
