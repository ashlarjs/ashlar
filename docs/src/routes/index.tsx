import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { PmCommand, SiteHeader } from "quartzdocs";
import { For } from "solid-js";
import { Aurora } from "../components/aurora.tsx";

export const route = defineFileRoute("/", { info: ssg() });

const FEATURES = [
  {
    title: "The official Solid 2 stack",
    body: "Pages are Solid components, routes are @solidjs/router routes, the server is Solid's start mode. AshlarJS adds what sits around them.",
  },
  {
    title: "Prerendered or streamed, per page",
    body: "ssg() renders a page to HTML at build time; it hydrates in the browser. Other pages stream from the server on each request.",
  },
  {
    title: "MDX pages",
    body: "An .mdx file in src/routes is a page: frontmatter for the title, a table of contents, code highlighted at build time, live components inline.",
  },
  {
    title: "Static, Node or Cloudflare",
    body: "One option picks the target. A static build is plain files; a Node build is a fetch handler; a Cloudflare build is a Worker.",
  },
  {
    title: "Endpoints and redirects",
    body: "A .ts file exporting GET is an endpoint, prerendered to a file when it can be. Redirects are answered by middleware and written to _redirects.",
  },
  {
    title: "Errors that point at the line",
    body: "A page that fails to prerender shows its file, line and code frame, and fails the build, instead of a stack through the bundle.",
  },
];

export default function Home() {
  return (
    <div class="min-h-svh bg-background">
      <Title>AshlarJS · The Solid 2 framework</Title>
      <Meta
        name="description"
        content="The Solid 2 framework for sites that render on the server and hydrate."
      />
      <SiteHeader />
      <main class="mx-auto flex max-w-5xl flex-col gap-16 px-5 pt-8 pb-24 sm:px-8">
        <Aurora class="-mx-5 rounded-3xl px-5 py-14 sm:-mx-8 sm:px-8 sm:py-16" intensity={0.45}>
          <section class="flex max-w-2xl flex-col gap-6">
            <h1 class="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              The Solid 2 framework for sites that render on the server
            </h1>
            <p class="text-lg text-pretty text-muted-foreground">
              AshlarJS puts the official Solid 2 stack together: file routes, streaming server
              rendering, prerendered pages and MDX, built for a static host, a Node server or
              Cloudflare.
            </p>
            <div class="flex flex-wrap items-center gap-3">
              <a
                href="/docs"
                class="flex h-9 items-center rounded-full bg-foreground px-4 text-ui-lg font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline"
              >
                Read the docs
              </a>
              <a
                href="/docs/installation"
                class="flex h-9 items-center rounded-full bg-secondary px-4 text-ui-lg font-medium outline-none hover:bg-fill-active focus-key:focus-underline"
              >
                Create an app
              </a>
              <a
                href="/docs/using-with-ai"
                class="flex h-9 items-center rounded-full px-3 text-ui-lg font-medium text-muted-foreground outline-none hover:text-foreground focus-key:focus-underline"
              >
                Using with AI · llms.txt
              </a>
            </div>
            <div class="max-w-md">
              <PmCommand command="pnpm create ashlarjs my-app" />
            </div>
          </section>
        </Aurora>
        <section class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <For each={FEATURES}>
            {(f) => (
              <div class="flex flex-col gap-1.5 rounded-2xl bg-shell p-5">
                <h2 class="text-ui-lg font-semibold">{f.title}</h2>
                <p class="text-ui text-muted-foreground">{f.body}</p>
              </div>
            )}
          </For>
        </section>
      </main>
    </div>
  );
}
