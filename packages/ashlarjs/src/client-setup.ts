/**
 * Runs before hydration (start mode `clientSetup`, wired by the preset).
 *
 * A prerendered (SSG) page was rendered once for its build-time URL, without
 * the visitor's query string or hash. Hydrating against the real URL would make
 * the client compute different values than the server HTML, and hydration keeps
 * the server's text. So: hydrate against the build-time URL, then restore the
 * real one after hydration settles (`<AshlarRuntime />`).
 */
export const SSG_META = "ashlar-ssg";
export const RESTORE_KEY = "__ASHLAR_SSG_RESTORE__";

const ssgUrl = document.querySelector<HTMLMetaElement>(`meta[name="${SSG_META}"]`)?.content;
if (ssgUrl) {
  const real = location.pathname + location.search + location.hash;
  if (real !== ssgUrl) {
    (window as unknown as Record<string, unknown>)[RESTORE_KEY] = real;
    history.replaceState(history.state, "", ssgUrl);
  }
}
