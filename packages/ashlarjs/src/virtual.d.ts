declare module "virtual:ashlarjs/config" {
  import type { I18nConfig } from "./i18n-core.ts";
  const config: { i18n: I18nConfig | null; siteUrl: string | null };
  export default config;
}
