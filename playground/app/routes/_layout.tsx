import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { Link, useRouter, useQueryStats } from "ashlarjs";
import { Badge } from "@ashlar-ui/ui/components/badge";
import { Button } from "@ashlar-ui/ui/components/button";

const DOC_ITEMS = [
  { slug: "button", title: "Button" },
  { slug: "calendar", title: "Calendar" },
  { slug: "tabs", title: "Tabs" },
  { slug: "card", title: "Card" },
  { slug: "alert", title: "Alert" },
];

export default function RootLayout(props: { children: JSX.Element }) {
  const router = useRouter();
  const stats = useQueryStats();
  const [sidebarClicks, setSidebarClicks] = createSignal(0);
  const [dark, setDark] = createSignal(true);

  const toggleTheme = () => {
    const next = !dark();
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  };

  return (
    <div class="flex min-h-screen bg-background text-foreground">
      {/* Persistent Sidebar */}
      <aside class="sticky top-0 flex h-screen w-64 shrink-0 flex-col justify-between bg-shell p-4">
        <div class="flex flex-col gap-6">
          <div class="flex items-center justify-between px-2">
            <Link to="/" class="flex items-center gap-2 text-ui-lg font-semibold tracking-tight text-foreground">
              <span class="grid size-6 place-items-center rounded-lg bg-foreground text-ui-xs font-bold text-background">A</span>
              AshlarJS
            </Link>
            <Badge size="sm">v0.1</Badge>
          </div>

          <nav class="flex flex-col gap-1">
            <div class="px-2 pb-1 text-ui-xs font-medium text-muted-foreground">Overview</div>
            <Link
              to="/"
              class="rounded-xl px-3 py-2 text-ui text-muted-foreground transition hover:bg-secondary hover:text-foreground data-[active]:bg-secondary data-[active]:font-medium data-[active]:text-foreground"
            >
              Home
            </Link>
            <Link
              to="/guide"
              class="rounded-xl px-3 py-2 text-ui text-muted-foreground transition hover:bg-secondary hover:text-foreground data-[active]:bg-secondary data-[active]:font-medium data-[active]:text-foreground"
            >
              Guide (.mdx)
            </Link>

            <div class="mt-4 px-2 pb-1 text-ui-xs font-medium text-muted-foreground">
              AshlarUI Components
            </div>
            {DOC_ITEMS.map((item) => (
              <Link
                to="/docs/$slug"
                params={{ slug: item.slug }}
                class="rounded-xl px-3 py-2 text-ui text-muted-foreground transition hover:bg-secondary hover:text-foreground data-[active]:bg-secondary data-[active]:font-medium data-[active]:text-foreground"
              >
                {item.title}
              </Link>
            ))}
          </nav>
        </div>

        {/* Persistent Layout Proof */}
        <div class="surface-card p-3.5">
          <div class="text-ui-xs font-medium text-foreground">Persistent Root State</div>
          <p class="mt-1 text-ui-xs text-muted-foreground">Click, then switch routes — never resets.</p>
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

      {/* Main Content + Live Telemetry Bar */}
      <div class="flex min-w-0 flex-1 flex-col">
        <header class="sticky top-0 z-10 flex items-center justify-between gap-4 bg-background/90 px-8 py-3 backdrop-blur-md">
          <div class="flex items-center gap-2 font-mono text-ui-xs text-muted-foreground">
            <span
              class={`size-2 rounded-full ${router.isTransitioning() ? "bg-warning animate-pulse" : "bg-success"}`}
            />
            <span>{router.pathname()}{router.searchRaw()}</span>
          </div>
          <div class="flex items-center gap-2 font-mono text-ui-xs">
            <Badge size="sm">mode: {router.activeMode()}</Badge>
            <Badge size="sm">preloads: {router.preloadCount()}</Badge>
            <Badge size="sm">cache hits: {stats().hits}</Badge>
            <Button variant="secondary" size="sm" onClick={toggleTheme} class="ms-1">
              {dark() ? "Light" : "Dark"}
            </Button>
          </div>
        </header>

        <main class="mx-auto w-full max-w-4xl flex-1 px-8 py-10">{props.children}</main>
      </div>
    </div>
  );
}
