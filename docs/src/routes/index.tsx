import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { CodeBlock, PmCommand, SiteHeader } from "quartzdocs";
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { Aurora } from "../components/aurora.tsx";
import { ProjectStage } from "../components/landing/project-stage.tsx";
import { Terminal, type Line } from "../components/landing/terminal.tsx";
import "../styles/landing.css";
import { VERSION } from "../version.ts";

export const route = defineFileRoute("/", { info: ssg() });

// Every sample below is taken from these docs; the error block follows ashlar build's real format
// (packages/ashlarjs/src/errors.ts).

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

// One accent hue (the theme's info blue) for every glow on the page.
const GLOW = [
  "oklch(62% 0.2 262)",
  "oklch(55% 0.17 250)",
  "oklch(70% 0.14 240)",
  "oklch(50% 0.2 275)",
];

const primary =
  "flex h-10 items-center rounded-full bg-foreground px-5 text-ui-lg font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline";
const secondary =
  "flex h-10 items-center rounded-full px-5 text-ui-lg font-medium shadow-[var(--landing-raised)] outline-none hover:bg-fill-hover focus-key:focus-underline";

/** A section of the sheet: a hairline above, the content between the page's two rails. */
function Band(props: { children: JSX.Element; class?: string }): JSX.Element {
  return (
    <section class="border-t border-[var(--landing-divider)]">
      <div
        class={["mx-auto w-full max-w-6xl border-x border-[var(--landing-divider)]", props.class]}
      >
        {props.children}
      </div>
    </section>
  );
}

/** A centred section heading over a full-width grid. */
function Heading(props: { title: string; lede: string }): JSX.Element {
  return (
    <div class="flex flex-col items-center gap-4 px-5 py-20 text-center sm:px-8 sm:py-24">
      <h2 class="max-w-3xl text-4xl leading-[1.05] font-medium tracking-[-0.04em] text-balance sm:text-[3.25rem]">
        {props.title}
      </h2>
      <p class="max-w-xl text-lg text-pretty text-muted-foreground">{props.lede}</p>
    </div>
  );
}

const cell = "flex min-w-0 flex-col gap-5 bg-background p-6 sm:p-8";

export default function Home() {
  return (
    <div class="min-h-svh overflow-x-clip bg-background">
      <Title>AshlarJS · The Solid 2 framework</Title>
      <Meta
        name="description"
        content="The Solid 2 framework for sites that render on the server and hydrate."
      />
      <SiteHeader />

      <main>
        {/* Hero */}
        <div class="relative">
          <Aurora
            aria-hidden="true"
            colors={GLOW}
            class="landing-glow pointer-events-none absolute inset-x-0 -top-24 h-[44rem]"
            intensity={0.45}
          />
          <div class="relative mx-auto flex w-full max-w-6xl flex-col gap-16 border-x border-[var(--landing-divider)] px-5 pt-16 pb-20 sm:px-8 sm:pt-24">
            <section class="mx-auto flex max-w-5xl flex-col items-center gap-7 text-center">
              <a
                href="https://github.com/ashlarjs/ashlar/releases"
                class="flex h-7 items-center gap-2 rounded-full bg-background/60 px-3 text-ui-sm text-muted-foreground shadow-[var(--landing-raised)] backdrop-blur outline-none hover:text-foreground focus-key:focus-underline"
              >
                <span class="font-medium text-foreground">AshlarJS {VERSION}</span>
                <span>is on npm</span>
              </a>
              <h1 class="text-5xl leading-[1.02] font-medium tracking-[-0.045em] text-balance sm:text-7xl">
                The Solid 2 framework{" "}
                <span class="text-muted-foreground sm:block">
                  for sites that render on the server
                </span>
              </h1>
              <p class="max-w-xl text-lg text-pretty text-muted-foreground">
                File routes, streaming server rendering, prerendered pages and MDX on the official
                Solid 2 stack. Deploy to a static host, a Node server or Cloudflare.
              </p>
              <div class="flex flex-wrap items-center justify-center gap-3">
                <a href="/docs/installation" class={primary}>
                  Get started
                </a>
                <a href="https://github.com/ashlarjs/ashlar" class={secondary}>
                  View on GitHub
                </a>
              </div>
              <div class="w-full max-w-sm text-left">
                <PmCommand command="pnpm create ashlarjs my-app" />
              </div>
            </section>
            <ProjectStage />
          </div>
        </div>

        {/* What you write */}
        <Band>
          <Heading
            title="Everything a site needs, from one routes folder"
            lede="Pages, content and endpoints are files. This is the code you write."
          />
          <div class="grid gap-px border-t border-[var(--landing-divider)] bg-[var(--landing-divider)] md:grid-cols-2">
            <For each={SAMPLES}>
              {(s) => (
                <div class={cell}>
                  <div class="flex flex-col gap-1.5">
                    <h3 class="text-lg font-medium tracking-[-0.02em]">{s.title}</h3>
                    <p class="max-w-md text-ui-lg text-pretty text-muted-foreground">{s.body}</p>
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
        </Band>

        {/* Errors and config */}
        <Band class="grid gap-px bg-[var(--landing-divider)] lg:grid-cols-2">
          <div class={cell}>
            <div class="flex flex-col gap-1.5">
              <h3 class="text-lg font-medium tracking-[-0.02em]">Errors that point at the line</h3>
              <p class="max-w-md text-ui-lg text-pretty text-muted-foreground">
                A page that fails to prerender fails the build, with its file, line and code frame.
              </p>
            </div>
            <Terminal title="Terminal" lines={ERROR_LINES} class="flex-1" />
          </div>
          <div class={cell}>
            <div class="flex flex-col gap-1.5">
              <h3 class="text-lg font-medium tracking-[-0.02em]">One plugin, one config file</h3>
              <p class="max-w-md text-ui-lg text-pretty text-muted-foreground">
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
        </Band>

        <Band class="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-6 sm:px-8">
          <span class="text-ui-lg text-muted-foreground">Also in the box</span>
          <For each={ALSO}>
            {([label, href]) => (
              <a
                href={href}
                class="text-ui-lg font-medium outline-none hover:underline focus-key:focus-underline"
              >
                {label}
              </a>
            )}
          </For>
        </Band>

        {/* Foundation */}
        <Band>
          <Heading
            title="Built on the official Solid 2 stack"
            lede="No fork of the router, no custom compiler. AshlarJS wires the official packages together."
          />
          <div class="grid gap-px border-t border-[var(--landing-divider)] bg-[var(--landing-divider)] sm:grid-cols-2 lg:grid-cols-4">
            <For each={FOUNDATION}>
              {(f) => (
                <div class="flex flex-col gap-3 bg-background p-6 sm:p-7">
                  <span class="text-lg font-medium tracking-[-0.02em]">{f.name}</span>
                  <code class="w-fit font-mono text-[0.75rem] text-info-text">{f.pkg}</code>
                  <p class="text-ui-lg leading-relaxed text-pretty text-muted-foreground">
                    {f.body}
                  </p>
                </div>
              )}
            </For>
          </div>
        </Band>

        {/* Deploy */}
        <Band>
          <Heading
            title="Deploy anywhere"
            lede="The same app builds for four kinds of host. One option picks the target."
          />
          <div class="grid gap-px border-t border-[var(--landing-divider)] bg-[var(--landing-divider)] md:grid-cols-2 xl:grid-cols-4">
            <For each={TARGETS}>
              {(t) => (
                <div class="flex flex-col gap-4 bg-background p-6 sm:p-8">
                  <span class="text-2xl font-medium tracking-[-0.03em]">{t.name}</span>
                  <code class="w-fit rounded-lg bg-fill-hover px-2.5 py-1.5 font-mono text-[0.75rem]">
                    {t.config}
                  </code>
                  <p class="text-ui-lg leading-relaxed text-pretty text-muted-foreground">
                    {t.body}
                  </p>
                </div>
              )}
            </For>
          </div>
        </Band>

        {/* Agents */}
        <Band class="grid gap-px bg-[var(--landing-divider)] lg:grid-cols-[1fr_1.3fr]">
          <div class="flex flex-col gap-6 bg-background p-6 sm:p-10">
            <h2 class="text-3xl leading-[1.1] font-medium tracking-[-0.035em] text-balance sm:text-4xl">
              Built for coding agents
            </h2>
            <p class="text-lg text-pretty text-muted-foreground">
              The docs ship as Markdown, so an agent reads them the way you wrote them.
            </p>
            <ul class="flex flex-col divide-y divide-[var(--landing-divider)] text-ui-lg">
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
          <div class="flex flex-col justify-center bg-background p-6 sm:p-10">
            <div class="flex flex-col overflow-hidden rounded-xl bg-card shadow-[var(--landing-raised)]">
              <div class="flex h-8 items-center border-b border-[var(--landing-divider)] px-3.5 text-ui-sm text-muted-foreground">
                A prompt that works
              </div>
              <pre class="overflow-x-auto p-4 font-mono text-[0.75rem] leading-[1.7] whitespace-pre-wrap text-foreground/85">
                {AGENT_PROMPT}
              </pre>
            </div>
          </div>
        </Band>

        {/* Open source */}
        <Band>
          <Heading
            title="Free and open source"
            lede="MIT licensed and built in the open. Read the source, file an issue, follow the releases."
          />
          <div class="grid gap-px border-t border-[var(--landing-divider)] bg-[var(--landing-divider)] md:grid-cols-3">
            <For each={OPEN}>
              {(o) => (
                <a
                  href={o.href}
                  class="flex flex-col gap-3 bg-background p-6 outline-none hover:bg-fill-hover focus-key:focus-underline sm:p-8"
                >
                  <div class="flex items-baseline justify-between gap-3">
                    <span class="text-lg font-medium tracking-[-0.02em]">{o.title}</span>
                    <span class="font-mono text-[0.75rem] text-muted-foreground">{o.meta}</span>
                  </div>
                  <span class="text-ui-lg leading-relaxed text-pretty text-muted-foreground">
                    {o.body}
                  </span>
                </a>
              )}
            </For>
          </div>
        </Band>

        {/* Close */}
        <section class="relative overflow-hidden border-t border-[var(--landing-divider)]">
          <Aurora
            aria-hidden="true"
            colors={GLOW}
            class="landing-glow pointer-events-none absolute inset-0"
            intensity={0.35}
          />
          <div class="relative mx-auto flex w-full max-w-6xl flex-col items-center gap-7 border-x border-[var(--landing-divider)] px-5 py-28 text-center sm:px-8 sm:py-36">
            <h2 class="text-4xl leading-[1.05] font-medium tracking-[-0.04em] text-balance sm:text-6xl">
              Start building with AshlarJS
            </h2>
            <p class="max-w-md text-lg text-pretty text-muted-foreground">
              One command scaffolds a Solid 2 site with routes, MDX and a deploy target.
            </p>
            <div class="w-full max-w-sm text-left">
              <PmCommand command="pnpm create ashlarjs my-app" />
            </div>
            <a href="/docs" class={primary}>
              Read the docs
            </a>
          </div>
        </section>
      </main>

      <footer class="border-t border-[var(--landing-divider)]">
        <div class="mx-auto grid w-full max-w-6xl gap-10 border-x border-[var(--landing-divider)] px-5 pt-14 pb-10 sm:px-8 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div class="flex flex-col gap-2">
            <span class="text-lg font-medium tracking-[-0.02em]">AshlarJS</span>
            <span class="max-w-xs text-ui-lg text-muted-foreground">
              The Solid 2 framework for sites that render on the server and hydrate.
            </span>
          </div>
          <For each={FOOTER}>
            {(col) => (
              <div class="flex flex-col gap-2.5">
                <span class="text-ui-sm text-muted-foreground">{col.title}</span>
                <For each={col.links}>
                  {([label, href]) => (
                    <a
                      href={href}
                      class="w-fit text-ui-lg outline-none hover:underline focus-key:focus-underline"
                    >
                      {label}
                    </a>
                  )}
                </For>
              </div>
            )}
          </For>
          <div class="text-ui-sm text-muted-foreground md:col-span-4">
            MIT licensed. Version {VERSION}.
          </div>
        </div>
      </footer>
    </div>
  );
}
