declare module "virtual:ashlarjs/config" {
  import type { DeployTarget } from "./deploy.ts";
  import type { I18nConfig } from "./i18n-core.ts";
  import type { NormalizedPwaConfig } from "./pwa-core.ts";
  import type { Redirect } from "./redirects.ts";
  const config: {
    i18n: I18nConfig | null;
    siteUrl: string | null;
    deploy: DeployTarget;
    redirects: Redirect[];
    pwa: NormalizedPwaConfig | null;
  };
  export default config;
}
