import type { JSX } from "@solidjs/web";
import { CodeBlock } from "quartzdocs";
import { createSignal, For } from "solid-js";
import { VERSION } from "../../version.ts";

/*
 * The hero's product stage: a sample project's src/routes as compact editor tabs, the selected
 * file with syntax highlighting, and what `ashlar build` reports for it.
 */

type RouteFile = {
  path: string;
  lang: string;
  /** The URL as the build report prints it. */
  url: string;
  mark: "○" | "λ" | "◇";
  size?: string;
  code: string;
};

const FILES: RouteFile[] = [
  {
    path: "index.tsx",
    lang: "tsx",
    url: "/",
    mark: "○",
    size: "4.1 kB",
    code: `import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";

export const route = defineFileRoute("/", { info: ssg() });

export default function Home() {
  return <h1>Hello from Solid 2</h1>;
}`,
  },
  {
    path: "blog/hello.mdx",
    lang: "mdx",
    url: "/blog/hello",
    mark: "○",
    size: "6.8 kB",
    code: `---
title: Hello, AshlarJS
---

import { Counter } from "../../components/counter.tsx";

# {frontmatter.title}

Written in MDX, prerendered at build time,
with a live Solid component inline:

<Counter />`,
  },
  {
    path: "dashboard.tsx",
    lang: "tsx",
    url: "/dashboard",
    mark: "λ",
    code: `import { defineFileRoute } from "@solidjs/router/fs";
import { ssr } from "ashlarjs";
import { createMemo, Loading } from "solid-js";

export const route = defineFileRoute("/dashboard", { info: ssr() });

export default function Dashboard() {
  const stats = createMemo(() => fetchStats());
  return (
    <Loading fallback={<StatsSkeleton />}>
      <Stats data={stats()} />
    </Loading>
  );
}`,
  },
  {
    path: "feed.xml.ts",
    lang: "ts",
    url: "/feed.xml",
    mark: "◇",
    size: "2.3 kB",
    code: `export const prerender = true;

export function GET() {
  return new Response(renderFeed(), {
    headers: { "content-type": "application/rss+xml" },
  });
}`,
  },
  {
    path: "[...404].tsx",
    lang: "tsx",
    url: "/404.html",
    mark: "○",
    size: "3.9 kB",
    code: `import { httpStatus } from "@solidjs/web";

export const route = { preload: () => httpStatus(404) };

export default function NotFound() {
  return <h1>Page not found</h1>;
}`,
  },
];

const MODE = {
  "○": "Prerendered",
  λ: "Server-rendered",
  "◇": "Static file",
} as const;

// Report order: pages (with the 404) by URL, then server-rendered, then files.
const REPORT = [FILES[0], FILES[4], FILES[1], FILES[2], FILES[3]];

export function ProjectStage(): JSX.Element {
  const [selected, setSelected] = createSignal(FILES[0].path);
  const file = () => FILES.find((f) => f.path === selected()) ?? FILES[0];

  return (
    <div class="overflow-hidden rounded-2xl bg-card shadow-[var(--landing-float)]">
      {/* Compact editor tab strip */}
      <div class="flex items-center justify-between gap-2 border-b border-[var(--landing-divider)] px-2">
        <div
          role="tablist"
          aria-label="Sample project routes"
          class="flex min-w-0 items-center gap-0.5 overflow-x-auto py-1.5"
        >
          <For each={FILES}>
            {(f) => (
              <button
                type="button"
                role="tab"
                aria-selected={f.path === selected() ? "true" : "false"}
                onClick={() => setSelected(f.path)}
                class="flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 font-mono text-[0.75rem] text-muted-foreground outline-none transition-colors duration-quick hover:bg-fill-hover hover:text-foreground aria-selected:bg-fill-active aria-selected:text-foreground"
                data-focus="fill"
              >
                <span>{f.path}</span>
                <span
                  class={f.mark === "λ" ? "text-info-text" : "text-muted-foreground/70"}
                  aria-hidden="true"
                >
                  {f.mark}
                </span>
              </button>
            )}
          </For>
        </div>
        <span class="hidden shrink-0 rounded-md bg-fill-hover px-2 py-0.5 text-[0.6875rem] text-muted-foreground sm:inline-block">
          {MODE[file().mark]}
        </span>
      </div>

      {/* Split body: source code + build output */}
      <div class="grid min-w-0 lg:grid-cols-[1fr_23.5rem]">
        <CodeBlock
          showHeader={false}
          copyable={false}
          language={file().lang}
          code={file().code}
          class="rounded-none bg-transparent py-1 dark:bg-transparent"
        />

        <div class="flex flex-col justify-between border-t border-[var(--landing-divider)] bg-background/40 p-4 font-mono text-[0.75rem] leading-[1.6] sm:p-5 lg:border-t-0 lg:border-l">
          <div class="flex flex-col">
            <div class="mb-2.5 flex items-center justify-between gap-2">
              <span>
                <span class="text-muted-foreground">$ </span>
                <span class="text-foreground">ashlar build</span>
              </span>
              <span class="text-[0.6875rem] text-muted-foreground">v{VERSION}</span>
            </div>

            <div class="text-foreground/90">
              <span class="text-success-text">✓</span> Built client and server{" "}
              <span class="text-muted-foreground">1.12s</span>
            </div>
            <div class="mb-3 text-foreground/90">
              <span class="text-success-text">✓</span> Prerendered 3 pages, 1 file{" "}
              <span class="text-muted-foreground">0.31s</span>
            </div>

            <div class="mb-0.5 flex items-center justify-between px-2 text-[0.6875rem] font-semibold text-muted-foreground">
              <span>Route</span>
              <span>Size</span>
            </div>

            <div class="flex flex-col">
              <For each={REPORT}>
                {(f, i) => {
                  const branch = () => (i() === 0 ? "┌" : i() === REPORT.length - 1 ? "└" : "├");
                  const active = () => f.path === selected();
                  return (
                    <button
                      type="button"
                      onClick={() => setSelected(f.path)}
                      aria-current={active() ? "true" : undefined}
                      class={[
                        "flex w-full items-center justify-between rounded-md px-2 py-0.5 text-left transition-colors duration-quick outline-none hover:bg-fill-hover",
                        active() ? "bg-fill-active text-foreground" : "text-foreground/85",
                      ]}
                      data-focus="fill"
                    >
                      <span class="whitespace-pre">
                        <span class="text-muted-foreground">{branch()} </span>
                        <span
                          class={
                            f.mark === "λ"
                              ? "text-info-text"
                              : f.mark === "◇"
                                ? "text-muted-foreground"
                                : ""
                          }
                        >
                          {f.mark}
                        </span>{" "}
                        <span>{f.url}</span>
                      </span>
                      <span class="text-muted-foreground">{f.size ?? ""}</span>
                    </button>
                  );
                }}
              </For>
            </div>
          </div>

          <div class="mt-3 flex items-center justify-between gap-2 border-t border-[var(--landing-divider)] pt-2.5 text-[0.6875rem]">
            <span class="whitespace-pre text-muted-foreground">○ static λ server ◇ file</span>
            <span>
              <span class="text-success-text">✓</span>{" "}
              <span class="font-medium text-foreground">Done</span>{" "}
              <span class="text-muted-foreground">1.58s</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
