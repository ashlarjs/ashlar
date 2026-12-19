import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { CodeBlock, CodeCopyButton, Mark, PmCommand, SiteHeader, config } from "quartzdocs";
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { Eclipse } from "../components/eclipse.tsx";
import { ProjectStage } from "../components/landing/project-stage.tsx";
import { Terminal, type Line } from "../components/landing/terminal.tsx";
import { TextType } from "../components/text-type.tsx";
import "../styles/landing.css";
import { VERSION } from "../version.ts";

export const route = defineFileRoute("/", { info: ssg() });

const INSTALL_CMD = "pnpm create ashlarjs my-app";

const SAMPLES = [
  {
    title: "File routes",
    body: "A file in src/routes is a page. Params and links are typed from the folder.",
    file: "src/routes/about.tsx",
    lang: "tsx",
    source: `import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";

export const route = defineFileRoute("/about", { info: ssg() });

export default function About() {
  return <h1>About</h1>;
}`,
  },
  {
    title: "A render mode per page",
    body: "ssg() prerenders at build, ssr() streams on each request. One app mixes both.",
    file: "src/routes/blog/[slug].tsx",
    lang: "tsx",
    source: `import { ssg } from "ashlarjs";
import { posts } from "../../content/posts";

export const route = defineFileRoute("/blog/:slug", {
  info: ssg({
    staticPaths: () => posts.map((p) => ({ slug: p.slug })),
  }),
});`,
  },
  {
    title: "MDX pages",
    body: "Markdown and MDX in src/routes compile to Solid components, with frontmatter and a table of contents.",
    file: "src/routes/docs/getting-started.mdx",
    lang: "mdx",
    source: `---
title: Getting started
---

import { Chart } from "../components/chart";

# Getting started

<Chart data={[3, 1, 4, 1, 5]} />`,
  },
  {
    title: "Endpoints",
    body: "A .ts file answers HTTP requests, or prerenders to a static file such as llms.txt.",
    file: "src/routes/api/time.ts",
    lang: "ts",
    source: `import type { APIEvent } from "filesystem-routing/api";

export function GET(event: APIEvent) {
  return Response.json({
    now: Date.now(),
    url: event.request.url,
  });
}`,
  },
];

const ERROR_LINES: Line[] = [
  { segments: [["dim", "$ "], "ashlar build"] },
  { segments: [] },
  {
    segments: [
      ["error", "  ✗"],
      ["strong", " TypeError: Cannot read properties of undefined"],
    ],
  },
  { segments: ["    ", ["path", "src/routes/blog/[slug].tsx:8:27"], ["dim", "  ·  /blog/hello"]] },
  { segments: [] },
  { segments: ["      ", ["dim", "7 |   const post = usePost();"]] },
  {
    segments: [
      "    ",
      ["error", ">"],
      " ",
      ["dim", "8 |"],
      "   return <h1>{post.title!.text}</h1>;",
    ],
    highlight: true,
  },
  { segments: ["        ", ["dim", "|"], "                           ", ["error", "^"]] },
  { segments: [] },
  {
    segments: [
      ["error", "  ✗"],
      ["strong", " Build failed"],
      ["dim", "  ·  1 URL failed"],
    ],
  },
];

const CONFIG = `import { ashlar } from "ashlarjs/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    ashlar({
      deploy: "cloudflare",
      siteUrl: "https://example.com",
      redirects: { "/old": "/new" },
    }),
  ],
});`;

const TARGETS = [
  {
    name: "Static",
    config: `deploy: "static"`,
    body: "Plain files in dist/client for any static host. Redirects become a _redirects file.",
  },
  {
    name: "Node",
    config: `deploy: "node"`,
    body: "The default. Prerendered pages are files; the rest streams from dist/server/node.js.",
  },
  {
    name: "Bun",
    config: `deploy: "bun"`,
    body: "The same server on Bun.serve. Run dist/server/bun.js; no adapter in between.",
  },
  {
    name: "Cloudflare",
    config: `deploy: "cloudflare"`,
    body: "A Worker. Prerendered pages are static assets; the rest runs Solid's handler.",
  },
];

const FOUNDATION = [
  {
    name: "Solid 2",
    pkg: "solid-js",
    body: "Fine-grained reactivity with async in the graph. No virtual DOM, no React APIs.",
  },
  {
    name: "Solid Router",
    pkg: "@solidjs/router",
    body: "File routes, preloading and typed paths come from the official router, not a fork.",
  },
  {
    name: "Vite+",
    pkg: "vite-plus",
    body: "vp dev and vp check run the app. AshlarJS is one plugin in vite.config.ts.",
  },
  {
    name: "MDX and Shiki",
    pkg: "@mdx-js/rollup",
    body: "Content pages compile with MDX, and code blocks are highlighted at build time.",
  },
];

const AGENT_PROMPT = `This project uses AshlarJS on Solid 2. Read https://js.ashlarui.com/llms.txt first.
Use file routes in src/routes with defineFileRoute, ssg() or ssr(), and typed paths from src/router.ts.
This is Solid 2: no React APIs, use class (not className), and use omit/merge instead of splitProps/mergeProps.
Run dev with \`vp dev\` and build with \`ashlar build\`.`;

const ALSO = [
  ["Redirects", "/docs/routing/redirects"],
  ["i18n", "/docs/content/i18n"],
  ["PWA", "/docs/deploy/pwa"],
  ["Content API", "/docs/content/content-api"],
  ["Layouts", "/docs/routing/pages"],
  ["CLI", "/docs/reference/cli"],
];

const OPEN = [
  {
    title: "GitHub",
    meta: "ashlarjs/ashlar",
    body: "Source, issues and releases for the framework and create-ashlarjs.",
    href: "https://github.com/ashlarjs/ashlar",
  },
  {
    title: "npm",
    meta: `ashlarjs ${VERSION}`,
    body: "The framework and its scaffolder, published from tagged releases.",
    href: "https://www.npmjs.com/package/ashlarjs",
  },
  {
    title: "AshlarUI",
    meta: "ashlarui.com",
    body: "The Solid 2 component library these docs are built with.",
    href: "https://ashlarui.com",
  },
];

const FOOTER = [
  {
    title: "Docs",
    links: [
      ["Installation", "/docs/installation"],
      ["Pages", "/docs/routing/pages"],
      ["Render modes", "/docs/routing/render-modes"],
      ["Deploy targets", "/docs/deploy/targets"],
      ["Configuration", "/docs/reference/configuration"],
    ],
  },
  {
    title: "For agents",
    links: [
      ["Using with AI", "/docs/using-with-ai"],
      ["llms.txt", "/llms.txt"],
      ["llms-full.txt", "/llms-full.txt"],
    ],
  },
  {
    title: "Project",
    links: [
      ["GitHub", "https://github.com/ashlarjs/ashlar"],
      ["Releases", "https://github.com/ashlarjs/ashlar/releases"],
      ["npm", "https://www.npmjs.com/package/ashlarjs"],
      ["AshlarUI", "https://ashlarui.com"],
    ],
  },
];

const heading =
  "text-2xl font-semibold leading-[1.08] tracking-[-0.035em] text-balance sm:text-3xl lg:text-[2.4rem]";
const rail = "mx-auto max-w-7xl px-5 sm:px-8 lg:px-12";
const card =
  "flex min-w-0 flex-col gap-5 rounded-2xl bg-card p-6 shadow-[inset_0_0_0_1px_var(--border)] sm:p-7";

function ArrowRight(props: { class?: string }): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={props.class ?? "size-3.5"}
    >
      <path d="M3.5 8h9m0 0L8.75 4.25M12.5 8l-3.75 3.75" />
    </svg>
  );
}

function ArrowUpRight(props: { class?: string }): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={props.class ?? "size-4"}
    >
      <path d="M4.5 11.5 11.5 4.5m0 0H6m5.5 0V10" />
    </svg>
  );
}

function SectionHeading(props: {
  id: string;
  eyebrow: string;
  title: string;
  lede: string;
}): JSX.Element {
  return (
    <div class="max-w-2xl">
      <span class="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
        {props.eyebrow}
      </span>
      <h2 id={props.id} class={"mt-2.5 " + heading}>
        {props.title}
      </h2>
      <p class="mt-2.5 text-base leading-relaxed text-pretty text-muted-foreground">{props.lede}</p>
    </div>
  );
}

export default function Home() {
  return (
    <div class="min-h-svh bg-canvas">
      <Title>AshlarJS · The Solid 2 framework</Title>
      <Meta
        name="description"
        content="The Solid 2 framework for sites that render on the server and hydrate."
      />
      <SiteHeader transparent />

      <main class="relative overflow-x-clip">
        {/* Hero: sticky orbital shader field with an elevated rounded sheet sliding over it */}
        <section class="relative isolate">
          <div class="sticky top-0 h-svh overflow-clip [--foreground:#f8fafc] [--muted-foreground:rgb(248_250_252/0.82)] [text-shadow:0_1px_14px_rgb(0_0_0/0.5)]">
            <div aria-hidden="true" class="pointer-events-none absolute inset-0">
              <Eclipse
                preset="lunar"
                shape="dome"
                scrim={0.45}
                interactive={false}
                maxPixels={4_000_000}
                class="size-full"
              />
            </div>

            <div class="relative mx-auto flex max-w-5xl flex-col items-center px-5 pt-28 pb-14 text-center sm:px-8 sm:pt-30 lg:pt-32">
              <a
                href="https://github.com/ashlarjs/ashlar/releases"
                class="group inline-flex items-center gap-3 rounded-full px-1 py-1 text-ui-sm font-medium text-foreground/78 outline-none transition-colors hover:text-foreground focus-key:focus-underline"
              >
                <span class="relative inline-flex flex-col items-center pe-0.5 pb-1">
                  <span class="bg-linear-to-r from-[oklch(80%_0.12_230)] via-[oklch(76%_0.15_275)] to-[oklch(78%_0.16_330)] bg-clip-text text-[14px] font-semibold italic tracking-tight text-transparent">
                    New
                  </span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 40 6"
                    fill="none"
                    preserveAspectRatio="none"
                    class="absolute inset-x-0 bottom-0 h-1.5 w-full"
                  >
                    <defs>
                      <linearGradient id="new-squiggle" x1="0" x2="1" y1="0" y2="0">
                        <stop offset="0" stop-color="oklch(74.6% 0.16 232.66)" />
                        <stop offset="0.5" stop-color="oklch(70.2% 0.183 275)" />
                        <stop offset="1" stop-color="oklch(71.8% 0.202 330)" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M1 3.5 C 7 0.5, 12 6, 20 3 S 33 0.5, 39 3.5"
                      stroke="url(#new-squiggle)"
                      stroke-width="1.6"
                      stroke-linecap="round"
                    />
                  </svg>
                </span>
                <span aria-hidden="true" class="h-3.5 w-px bg-foreground/20" />
                <span>AshlarJS {VERSION} is on npm</span>
                <ArrowRight class="size-3 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </a>

              <h1 class="mt-6 text-[clamp(2.4rem,5.2vw,4.25rem)] leading-[1.04] font-semibold tracking-[-0.042em] text-balance text-foreground">
                The Solid 2 framework
                <span class="block text-foreground/78">for sites that render on the server</span>
              </h1>

              <p class="mt-5 max-w-[34rem] text-[15.5px] leading-[1.62] text-pretty text-foreground/85 sm:text-[16.5px]">
                File routes, streaming server rendering, prerendered pages and MDX on the official
                Solid 2 stack. Deploy to a static host, a Node server or Cloudflare.
              </p>

              <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="/docs/installation"
                  class="group inline-flex h-10 items-center justify-center gap-2 rounded-control bg-white px-5 text-ui font-medium text-[#09090b] shadow-raised [text-shadow:none] outline-none transition-colors duration-150 hover:bg-white/90 focus-key:focus-underline"
                >
                  Get started
                  <ArrowRight class="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </a>
                <a
                  href="https://github.com/ashlarjs/ashlar"
                  class="inline-flex h-10 items-center justify-center gap-2 rounded-control bg-white/12 px-5 text-ui font-medium text-white backdrop-blur-md [text-shadow:none] outline-none transition-colors duration-150 hover:bg-white/20 focus-key:focus-underline"
                >
                  View on GitHub
                </a>
              </div>

              <div class="mt-7 inline-flex h-9 max-w-full items-center gap-2.5 rounded-control bg-white/10 ps-3.5 pe-0.5 font-mono text-[12.5px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)] backdrop-blur-md [text-shadow:none] transition-colors duration-150 ease-out hover:bg-white/14">
                <span aria-hidden="true" class="text-white/70 select-none">
                  $
                </span>
                <code class="min-w-0 overflow-hidden font-medium text-white">
                  <TextType
                    text={INSTALL_CMD}
                    speed={36}
                    delay={300}
                    punctuationPause={1}
                    class="[&>span]:whitespace-pre"
                  />
                </code>
                <CodeCopyButton
                  value={INSTALL_CMD}
                  label="Copy the install command"
                  class="size-8 rounded-control-md text-white/75 hover:bg-white/14 hover:text-white"
                />
              </div>
            </div>
          </div>

          <div
            aria-label="Interactive project stage"
            role="region"
            class="relative z-10 -mt-[max(0px,calc(100svh-39rem))] rounded-t-[2rem] border-t border-border/60 bg-canvas shadow-[0_-24px_60px_-20px_rgb(0_0_0/0.35)]"
          >
            <div class={rail + " pt-8 pb-14 lg:pb-20"}>
              <ProjectStage />
            </div>
          </div>
        </section>

        {/* Feature strip */}
        <section
          aria-label="Included capabilities"
          class="border-y border-border/60 bg-canvas py-5"
        >
          <div class={rail + " flex flex-wrap items-center justify-between gap-x-6 gap-y-3"}>
            <span class="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
              Also in the box
            </span>
            <div class="flex flex-wrap items-center gap-2">
              <For each={ALSO}>
                {([label, href]) => (
                  <a
                    href={href}
                    class="inline-flex items-center rounded-full bg-card px-3 py-1 text-ui-sm font-medium text-foreground/85 shadow-[inset_0_0_0_1px_var(--border)] outline-none transition-colors hover:bg-secondary hover:text-foreground focus-key:focus-underline"
                  >
                    {label}
                  </a>
                )}
              </For>
            </div>
          </div>
        </section>

        {/* What you write */}
        <section aria-labelledby="routes" class="border-t border-border/70">
          <div class={rail + " py-18 lg:py-24"}>
            <SectionHeading
              id="routes"
              eyebrow="01 / Routes & rendering"
              title="Everything a site needs, from one routes folder"
              lede="Pages, content and endpoints are files. This is the code you write."
            />
            <div class="mt-10 grid gap-4 md:grid-cols-2">
              <For each={SAMPLES}>
                {(s) => (
                  <div class={card}>
                    <div class="flex flex-col gap-1.5">
                      <h3 class="text-base font-semibold tracking-tight">{s.title}</h3>
                      <p class="max-w-md text-ui text-pretty text-muted-foreground">{s.body}</p>
                    </div>
                    <CodeBlock
                      title={s.file}
                      language={s.lang}
                      code={s.source}
                      class="flex-1 [&>div]:flex-1"
                    />
                  </div>
                )}
              </For>
            </div>
          </div>
        </section>

        {/* Errors and config */}
        <section aria-labelledby="dx" class="border-t border-border/70">
          <div class={rail + " py-18 lg:py-24"}>
            <SectionHeading
              id="dx"
              eyebrow="02 / Diagnostics & config"
              title="Clear failures, minimal setup"
              lede="Prerender errors point straight at the offending line, and every framework option lives on one Vite plugin."
            />
            <div class="mt-10 grid gap-4 lg:grid-cols-2">
              <div class={card}>
                <div class="flex flex-col gap-1.5">
                  <h3 class="text-base font-semibold tracking-tight">
                    Errors that point at the line
                  </h3>
                  <p class="max-w-md text-ui text-pretty text-muted-foreground">
                    A page that fails to prerender fails the build, with its file, line and code
                    frame.
                  </p>
                </div>
                <Terminal title="Terminal" lines={ERROR_LINES} class="flex-1" />
              </div>
              <div class={card}>
                <div class="flex flex-col gap-1.5">
                  <h3 class="text-base font-semibold tracking-tight">
                    One plugin, one config file
                  </h3>
                  <p class="max-w-md text-ui text-pretty text-muted-foreground">
                    Deploy target, site URL, redirects, i18n and PWA are options on one Vite plugin.
                  </p>
                </div>
                <CodeBlock
                  title="vite.config.ts"
                  language="ts"
                  code={CONFIG}
                  class="flex-1 [&>div]:flex-1"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Foundation */}
        <section aria-labelledby="foundation" class="border-t border-border/70">
          <div class={rail + " py-18 lg:py-24"}>
            <SectionHeading
              id="foundation"
              eyebrow="03 / Solid 2 stack"
              title="Built on the official Solid 2 stack"
              lede="No fork of the router, no custom compiler. AshlarJS wires the official packages together."
            />
            <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <For each={FOUNDATION}>
                {(f) => (
                  <div class="flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-[inset_0_0_0_1px_var(--border)]">
                    <span class="text-base font-semibold tracking-tight">{f.name}</span>
                    <code class="w-fit rounded-md bg-secondary px-2 py-0.5 font-mono text-[0.75rem] text-info-text">
                      {f.pkg}
                    </code>
                    <p class="text-ui leading-relaxed text-pretty text-muted-foreground">
                      {f.body}
                    </p>
                  </div>
                )}
              </For>
            </div>
          </div>
        </section>

        {/* Deploy */}
        <section aria-labelledby="deploy" class="border-t border-border/70">
          <div class={rail + " py-18 lg:py-24"}>
            <SectionHeading
              id="deploy"
              eyebrow="04 / Deploy anywhere"
              title="One app, four hosts"
              lede="The same app builds for four kinds of host. One option picks the target."
            />
            <div class="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <For each={TARGETS}>
                {(t) => (
                  <div class="flex flex-col gap-4 rounded-2xl bg-card p-6 shadow-[inset_0_0_0_1px_var(--border)]">
                    <span class="text-xl font-semibold tracking-[-0.025em]">{t.name}</span>
                    <code class="w-fit rounded-lg bg-secondary px-2.5 py-1 font-mono text-[0.75rem] text-foreground/90">
                      {t.config}
                    </code>
                    <p class="text-ui leading-relaxed text-pretty text-muted-foreground">
                      {t.body}
                    </p>
                  </div>
                )}
              </For>
            </div>
          </div>
        </section>

        {/* Agents */}
        <section aria-labelledby="agents" class="border-t border-border/70">
          <div class={rail + " py-18 lg:py-24"}>
            <div class="rounded-2xl bg-card p-6 shadow-[inset_0_0_0_1px_var(--border)] sm:p-8 lg:p-10">
              <div class="grid gap-8 lg:grid-cols-[1fr_1.25fr] lg:items-center">
                <div class="flex flex-col gap-5">
                  <div>
                    <span class="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
                      05 / Coding agents
                    </span>
                    <h2 id="agents" class={"mt-2.5 " + heading}>
                      Built for coding agents
                    </h2>
                    <p class="mt-2.5 text-base leading-relaxed text-pretty text-muted-foreground">
                      The docs ship as Markdown, so an agent reads them the way you wrote them.
                    </p>
                  </div>
                  <ul class="flex flex-col divide-y divide-border/70 text-ui">
                    <li class="flex flex-col gap-1 py-3">
                      <a
                        href="/llms.txt"
                        class="w-fit font-mono font-medium outline-none hover:underline focus-key:focus-underline"
                      >
                        /llms.txt
                      </a>
                      <span class="text-muted-foreground">
                        Every page with a one-line summary, and llms-full.txt in one fetch.
                      </span>
                    </li>
                    <li class="flex flex-col gap-1 py-3">
                      <span class="font-mono font-medium">.md</span>
                      <span class="text-muted-foreground">
                        Add it to any docs URL for the page as plain Markdown.
                      </span>
                    </li>
                    <li class="flex flex-col gap-1 py-3">
                      <a
                        href="/docs/using-with-ai"
                        class="w-fit font-medium outline-none hover:underline focus-key:focus-underline"
                      >
                        Agent skill
                      </a>
                      <span class="text-muted-foreground">
                        The conventions a model needs to write AshlarJS code, in one folder.
                      </span>
                    </li>
                  </ul>
                </div>

                <div class="flex flex-col overflow-hidden rounded-xl bg-surface shadow-[inset_0_0_0_1px_var(--border)]">
                  <div class="flex h-9 items-center justify-between border-b border-border/70 px-3.5 text-ui-sm text-muted-foreground">
                    <span>A prompt that works</span>
                    <CodeCopyButton value={AGENT_PROMPT} label="Copy the agent prompt" />
                  </div>
                  <pre class="overflow-x-auto p-4 font-mono text-[0.75rem] leading-[1.7] whitespace-pre-wrap text-foreground/85">
                    {AGENT_PROMPT}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Open source */}
        <section aria-labelledby="open-source" class="border-t border-border/70">
          <div class={rail + " py-18 lg:py-24"}>
            <SectionHeading
              id="open-source"
              eyebrow="06 / Open source"
              title="Free and open source"
              lede="MIT licensed and built in the open. Read the source, file an issue, follow the releases."
            />
            <div class="mt-10 grid gap-4 md:grid-cols-3">
              <For each={OPEN}>
                {(o) => (
                  <a
                    href={o.href}
                    class="group flex flex-col gap-3 rounded-2xl bg-card p-6 shadow-[inset_0_0_0_1px_var(--border)] outline-none transition-colors hover:bg-secondary/60 focus-key:focus-underline"
                  >
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-base font-semibold tracking-tight">{o.title}</span>
                      <span class="inline-flex items-center gap-1.5 font-mono text-[0.75rem] text-muted-foreground">
                        {o.meta}
                        <ArrowUpRight class="size-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground group-hover:opacity-100 motion-reduce:transition-none" />
                      </span>
                    </div>
                    <span class="text-ui leading-relaxed text-pretty text-muted-foreground">
                      {o.body}
                    </span>
                  </a>
                )}
              </For>
            </div>
          </div>
        </section>

        {/* Close */}
        <section aria-labelledby="start" class="border-t border-border/70">
          <div class={rail + " py-20 lg:py-28"}>
            <div class="mx-auto flex max-w-4xl flex-col items-center rounded-2xl bg-card px-6 py-14 text-center shadow-[inset_0_0_0_1px_var(--border)] sm:px-12 sm:py-16">
              <Mark svg={config.logo} class="mb-5 size-7 text-foreground" />
              <h2 id="start" class={heading}>
                Start building with AshlarJS
              </h2>
              <p class="mt-3 max-w-lg text-base text-pretty text-muted-foreground">
                One command scaffolds a Solid 2 site with routes, MDX and a deploy target.
              </p>
              <div class="mt-7 w-full max-w-xl text-start">
                <PmCommand command={INSTALL_CMD} />
              </div>
              <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="/docs/installation"
                  class="group inline-flex h-10 items-center justify-center gap-2 rounded-control bg-foreground px-5 text-ui font-medium text-background outline-none transition-opacity duration-150 hover:opacity-90 focus-key:focus-underline"
                >
                  Read the docs
                  <ArrowRight class="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </a>
                <a
                  href="/docs/reference/configuration"
                  class="inline-flex h-10 items-center justify-center rounded-control bg-secondary px-5 text-ui font-medium text-foreground outline-none transition-colors duration-150 hover:bg-fill-active focus-key:focus-underline"
                >
                  Configuration
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer class="border-t border-border/70 bg-canvas">
        <div class={rail + " grid gap-10 pt-14 pb-10 md:grid-cols-[1.5fr_repeat(3,1fr)]"}>
          <div class="flex flex-col gap-2">
            <span class="inline-flex items-center gap-2 text-base font-semibold tracking-[-0.02em]">
              <Mark svg={config.logo} class="size-[18px]" />
              AshlarJS
            </span>
            <span class="max-w-xs text-ui text-muted-foreground">
              The Solid 2 framework for sites that render on the server and hydrate.
            </span>
          </div>
          <For each={FOOTER}>
            {(col) => (
              <div class="flex flex-col gap-2.5">
                <span class="text-ui-sm font-medium text-muted-foreground">{col.title}</span>
                <For each={col.links}>
                  {([label, href]) => (
                    <a
                      href={href}
                      class="w-fit text-ui text-foreground/85 outline-none transition-colors hover:text-foreground hover:underline focus-key:focus-underline"
                    >
                      {label}
                    </a>
                  )}
                </For>
              </div>
            )}
          </For>
          <div class="border-t border-border/60 pt-6 text-ui-sm text-muted-foreground md:col-span-4">
            MIT licensed. Version {VERSION}.
          </div>
        </div>
      </footer>
    </div>
  );
}
