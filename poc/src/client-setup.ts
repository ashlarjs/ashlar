// AshlarJS candidate feature (runs before hydrate): an SSG page was rendered for
// its build-time URL. If the browser URL differs (query/hash), hydrate against
// the build-time URL so the DOM matches, then restore the real one after
// hydration settles (see ssg-location-sync.tsx).
const ssgUrl = document.querySelector<HTMLMetaElement>('meta[name="ashlar-ssg"]')?.content;
if (ssgUrl) {
  const real = location.pathname + location.search + location.hash;
  if (real !== ssgUrl) {
    (window as any).__ASHLAR_SSG_RESTORE__ = real;
    history.replaceState(history.state, "", ssgUrl);
  }
}
