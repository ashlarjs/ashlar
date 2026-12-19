import { Badge } from "@ashlar-ui/ui/components/badge";
import { Button } from "@ashlar-ui/ui/components/button";
import { Title } from "@solidjs/meta";
import { useIsRouting, useLocation } from "@solidjs/router";
import { AshlarRuntime } from "ashlarjs";
import { i18n, LocaleAlternates, setLocale, useLocale, useLocalePath } from "ashlarjs/i18n";
import { createSignal, For, Loading, type ParentProps } from "solid-js";
import { LOCALE_LABELS, messages } from "./i18n/messages";
import { paths, Router } from "./router";
import "./styles.css";

const DOC_ITEMS = [
  { slug: "button", title: "Button" },
  { slug: "calendar", title: "Calendar" },
  { slug: "tabs", title: "Tabs" },
  { slug: "card", title: "Card" },
  { slug: "alert", title: "Alert" },
];

const linkClass =
  "rounded-xl px-3 py-2 text-ui text-muted-foreground transition hover:bg-secondary hover:text-foreground data-[active]:bg-secondary data-[active]:font-medium data-[active]:text-foreground";

function RootLayout(props: ParentProps) {
  const isRouting = useIsRouting();
  const location = useLocation();
  const locale = useLocale();
  const lp = useLocalePath();
  const t = messages.useT();
  const [sidebarClicks, setSidebarClicks] = createSignal(0);
  const [dark, setDark] = createSignal(true);

  const toggleTheme = () => {
    const next = !dark();
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  };

  return (
    <div class="flex min-h-screen bg-background text-foreground">
      <Title>AshlarJS · SolidJS 2 Native Meta-Framework</Title>
      <AshlarRuntime />
      <LocaleAlternates />
      <aside class="sticky top-0 flex h-screen w-64 shrink-0 flex-col justify-between bg-shell p-4">
        <div class="flex flex-col gap-6">
          <div class="flex items-center justify-between px-2">
            <a
              href={lp(paths())}
              class="flex items-center gap-2 text-ui-lg font-semibold tracking-tight text-foreground"
            >
              <span class="grid size-6 place-items-center rounded-lg bg-foreground text-ui-xs font-bold text-background">
                A
              </span>
              AshlarJS
            </a>
            <Badge size="sm">v0.1</Badge>
          </div>

          <nav class="flex flex-col gap-1">
            <div class="px-2 pb-1 text-ui-xs font-medium text-muted-foreground">
              {t("overview")}
            </div>
            <a href={lp(paths())} class={linkClass} data-testid="nav-home">
              {t("home")}
            </a>
            <a href={lp(paths.guide())} class={linkClass}>
              {t("guide")}
            </a>

            <div
              class="mt-4 px-2 pb-1 text-ui-xs font-medium text-muted-foreground"
              data-testid="nav-components"
            >
              {t("components")}
            </div>
            <For each={DOC_ITEMS}>
              {(item) => (
                <a href={lp(paths.docs(item.slug))} class={linkClass}>
                  {item.title}
                </a>
              )}
            </For>
          </nav>
        </div>

        <nav class="mb-3 flex flex-wrap gap-1 px-1" aria-label={t("language")}>
          <For each={i18n?.locales ?? []}>
            {(code) =>
              // With the cookie / localStorage strategy the language is a choice, not a URL.
              i18n?.strategy && i18n.strategy !== "prefix" ? (
                <button
                  type="button"
                  onClick={() => setLocale(code)}
                  aria-pressed={code === locale() ? "true" : "false"}
                  data-testid={`lang-${code}`}
                  class={`rounded-lg px-2 py-1 text-ui-2xs transition hover:bg-secondary ${code === locale() ? "bg-secondary font-medium text-foreground" : "text-muted-foreground"}`}
                >
                  {LOCALE_LABELS[code]}
                </button>
              ) : (
                <a
                  href={lp(location.pathname + location.search, code)}
                  hreflang={code}
                  data-testid={`lang-${code}`}
                  class={`rounded-lg px-2 py-1 text-ui-2xs transition hover:bg-secondary ${code === locale() ? "bg-secondary font-medium text-foreground" : "text-muted-foreground"}`}
                >
                  {LOCALE_LABELS[code]}
                </a>
              )
            }
          </For>
        </nav>
        <div class="surface-card p-3.5">
          <div class="text-ui-xs font-medium text-foreground">Persistent Root State</div>
          <p class="mt-1 text-ui-xs text-muted-foreground">
            Click, then switch routes — never resets.
          </p>
          <Button
            variant="secondary"
            size="sm"
            data-testid="layout-counter"
            onClick={() => setSidebarClicks((c) => c + 1)}
            class="mt-2.5 w-full font-mono"
          >
            Layout ticks: {sidebarClicks()}
          </Button>
        </div>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <header class="sticky top-0 z-10 flex items-center justify-between gap-4 bg-background/90 px-8 py-3 backdrop-blur-md">
          <div class="flex items-center gap-2 font-mono text-ui-xs text-muted-foreground">
            <span
              class={`size-2 rounded-full ${isRouting() ? "bg-warning animate-pulse" : "bg-success"}`}
            />
            <span data-testid="location">
              {location.pathname}
              {location.search}
            </span>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            {dark() ? "Light" : "Dark"}
          </Button>
        </header>

        <main class="mx-auto w-full max-w-4xl flex-1 px-8 py-10">
          <Loading fallback={<div class="p-8 text-ui text-muted-foreground">Loading…</div>}>
            {props.children}
          </Loading>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      {(props) => (
        // The layout's words may load lazily (src/i18n/messages.ts), so it sits in a boundary.
        <Loading>
          <RootLayout>{props.children}</RootLayout>
        </Loading>
      )}
    </Router>
  );
}
