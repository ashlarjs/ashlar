import { useNavigate } from "@solidjs/router";
import { onSettled } from "solid-js";

// After hydration settles, move from the build-time URL back to the real one.
export function SsgLocationSync() {
  const navigate = useNavigate();
  onSettled(() => {
    const restore = (window as any).__ASHLAR_SSG_RESTORE__ as string | undefined;
    if (!restore) return;
    delete (window as any).__ASHLAR_SSG_RESTORE__;
    navigate(restore, { replace: true, scroll: false });
  });
  return null;
}
