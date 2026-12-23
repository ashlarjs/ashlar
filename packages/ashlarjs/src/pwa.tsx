import { isServer } from "@solidjs/web";
import { createSignal, Show, type Accessor } from "solid-js";
import config from "virtual:ashlarjs/config";
import type { NormalizedPwaConfig, PwaThemeColors } from "./pwa-core.ts";

export type {
  NormalizedPwaConfig,
  PwaConfig,
  PwaIcon,
  PwaManifestConfig,
  PwaCacheLimits,
  PwaNavigationStrategy,
  PwaRegisterType,
  PwaRuntimeRule,
  PwaStrategy,
  PwaShortcut,
  PwaThemeColors,
} from "./pwa-core.ts";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const [registered, setRegistered] = createSignal(false);
const [offlineReady, setOfflineReady] = createSignal(false);
const [needRefresh, setNeedRefresh] = createSignal(false);
const [canInstall, setCanInstall] = createSignal(false);
const [online, setOnline] = createSignal(isServer ? true : navigator.onLine);

let registration: ServiceWorkerRegistration | null = null;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
let refreshing = false;

function initBrowserListeners() {
  if (isServer || initialized) return;
  initialized = true;
  window.addEventListener("online", () => setOnline(true));
  window.addEventListener("offline", () => setOnline(false));
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    setCanInstall(true);
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    setCanInstall(false);
  });
}

function trackRegistration(reg: ServiceWorkerRegistration, pwa: NormalizedPwaConfig) {
  registration = reg;
  setRegistered(true);
  if (navigator.serviceWorker.controller) setOfflineReady(true);

  if (reg.waiting && navigator.serviceWorker.controller && pwa.registerType === "prompt") {
    setNeedRefresh(true);
  }

  reg.addEventListener("updatefound", () => {
    const worker = reg.installing;
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state !== "installed") return;
      if (navigator.serviceWorker.controller) {
        if (pwa.registerType === "prompt") setNeedRefresh(true);
      } else {
        setOfflineReady(true);
      }
    });
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    setOfflineReady(true);
    if (refreshing) {
      refreshing = false;
      window.location.reload();
    }
  });
}

/**
 * Registers the AshlarJS Service Worker when `pwa` is configured. Called automatically by
 * `<AshlarRuntime />` after hydration finishes, and safe to call manually (idempotent).
 */
export async function registerPwa(): Promise<ServiceWorkerRegistration | null> {
  if (isServer) return null;
  initBrowserListeners();
  const pwa = config.pwa;
  if (!pwa || !("serviceWorker" in navigator)) return null;
  const isDev = Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
  if (isDev && !pwa.devSw) return null;
  if (registration) return registration;

  try {
    const reg = await navigator.serviceWorker.register(`/${pwa.swFilename}`, {
      scope: pwa.manifest.scope,
    });
    trackRegistration(reg, pwa);
    return reg;
  } catch {
    return null;
  }
}

export type PwaState = {
  /** True when the browser supports Service Workers. */
  supported: boolean;
  /** True once the Service Worker has registered. */
  registered: Accessor<boolean>;
  /** True once the app is controlled or cached for offline use. */
  offlineReady: Accessor<boolean>;
  /** True in `registerType: "prompt"` mode when a new build is waiting to activate. */
  needRefresh: Accessor<boolean>;
  /** True when the browser has fired `beforeinstallprompt`. */
  canInstall: Accessor<boolean>;
  /** Reactive `navigator.onLine` status. */
  online: Accessor<boolean>;
  /** Activate a waiting Service Worker and reload to the new build. */
  applyUpdate: () => Promise<void>;
  /** Trigger the browser's native install prompt (when `canInstall()` is true). */
  promptInstall: () => Promise<"accepted" | "dismissed" | null>;
  /** Manually ask the browser to check for an updated Service Worker. */
  checkForUpdates: () => Promise<void>;
};

/**
 * Reactive PWA state and actions (offline readiness, update prompt, install prompt, online status).
 */
export function usePwa(): PwaState {
  initBrowserListeners();
  return {
    supported: !isServer && "serviceWorker" in navigator,
    registered,
    offlineReady,
    needRefresh,
    canInstall,
    online,
    async applyUpdate() {
      if (!registration?.waiting) return;
      refreshing = true;
      setNeedRefresh(false);
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
    },
    async promptInstall() {
      if (!deferredPrompt) return null;
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      setCanInstall(false);
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      return choice.outcome;
    },
    async checkForUpdates() {
      await registration?.update();
    },
  };
}

/**
 * Place inside `<head>` in `src/Document.tsx`: emits the Web App Manifest link, `theme-color`,
 * mobile web-app meta and optional Apple touch icon from `ashlar({ pwa })`.
 */
export function PwaHead() {
  const pwa = config.pwa;
  return (
    <Show when={pwa}>
      {(p) => (
        <>
          <link rel="manifest" href={`/${p().manifestFilename}`} />
          <Show when={typeof p().themeColor === "string" && (p().themeColor as string)}>
            {(color) => <meta name="theme-color" content={color()} />}
          </Show>
          <Show when={typeof p().themeColor === "object" && (p().themeColor as PwaThemeColors)}>
            {(colors) => (
              <>
                <meta
                  name="theme-color"
                  media="(prefers-color-scheme: light)"
                  content={colors().light}
                />
                <meta
                  name="theme-color"
                  media="(prefers-color-scheme: dark)"
                  content={colors().dark}
                />
              </>
            )}
          </Show>
          <meta name="mobile-web-app-capable" content="yes" />
          <Show when={p().appleTouchIcon}>
            {(icon) => <link rel="apple-touch-icon" href={icon()} />}
          </Show>
        </>
      )}
    </Show>
  );
}
