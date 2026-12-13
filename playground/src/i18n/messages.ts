const messages = {
  en: {
    overview: "Overview",
    home: "Home",
    guide: "Guide (.mdx)",
    components: "AshlarUI Components",
    language: "Language",
  },
  "zh-hant": {
    overview: "總覽",
    home: "首頁",
    guide: "指南 (.mdx)",
    components: "AshlarUI 元件",
    language: "語言",
  },
  ja: {
    overview: "概要",
    home: "ホーム",
    guide: "ガイド (.mdx)",
    components: "AshlarUI コンポーネント",
    language: "言語",
  },
} as const;

export type Locale = keyof typeof messages;
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  "zh-hant": "繁體中文",
  ja: "日本語",
};

export function t(locale: string, key: keyof (typeof messages)["en"]): string {
  return (messages[locale as Locale] ?? messages.en)[key];
}
