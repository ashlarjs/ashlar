import { defineMessages } from "ashlarjs/i18n";

/** English is the default locale and the shape every other locale follows. */
export const en = {
  overview: "Overview",
  home: "Home",
  guide: "Guide (.mdx)",
  components: "AshlarUI Components",
  language: "Language",
};

export type PlaygroundMessages = typeof en;

export const messages = defineMessages(en, {
  // Bundled: ready on the first render.
  "zh-hant": {
    overview: "總覽",
    home: "首頁",
    guide: "指南 (.mdx)",
    components: "AshlarUI 元件",
    language: "語言",
  },
  // Lazy: its own chunk, loaded the first time a Japanese page renders.
  ja: () => import("./locales/ja"),
});

export const LOCALE_LABELS: Record<string, string> = {
  en: "English",
  "zh-hant": "繁體中文",
  ja: "日本語",
};
