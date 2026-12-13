/// <reference types="vite-plus/client" />

declare module "virtual:ashlarjs/routes" {
  import type { LayoutComponent, ManifestRoute } from "ashlarjs/router";
  export const layouts: Record<string, () => Promise<{ default: LayoutComponent }>>;
  export const routes: ManifestRoute[];
}
