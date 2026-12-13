/**
 * Runs before hydration (start mode `clientSetup`, wired by the preset).
 *
 * A prerendered (SSG) page was rendered once for its build-time URL, without
 * the visitor's query string or hash. Hydrating against the real URL would make
 * the client compute different values than the server HTML, and hydration keeps
 * the server's text. So: hydrate against the build-time URL, then restore the
 * real one after hydration settles (`<AshlarRuntime />`).
 */
/**
 * The build-time URL, as an attribute on <html>. Not an element: Solid hydrates
 * the document by walking <head>'s children by position, so an extra element
 * there would shift every one after it.
 */
export const SSG_ATTR = "data-ashlar-ssg";
export const RESTORE_KEY = "__ASHLAR_SSG_RESTORE__";

const ssgUrl = document.documentElement.getAttribute(SSG_ATTR);
if (ssgUrl) {
  const real = location.pathname + location.search + location.hash;
  if (real !== ssgUrl) {
    (window as unknown as Record<string, unknown>)[RESTORE_KEY] = real;
    history.replaceState(history.state, "", ssgUrl);
  }
}
