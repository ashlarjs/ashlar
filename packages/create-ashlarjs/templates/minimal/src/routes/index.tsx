import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { createSignal } from "solid-js";
import { paths } from "../router";

// ssg(): `ashlar build` renders this page to HTML ahead of time; it hydrates in the browser.
export const route = defineFileRoute("/", { info: ssg() });

export default function Home() {
  const [count, setCount] = createSignal(0);

  return (
    <div class="home">
      <section class="hero">
        <div class="eyebrow">
          <span class="dot" aria-hidden="true" />
          <span>AshlarJS · Solid 2</span>
        </div>
        <h1>__APP_TITLE__</h1>
        <p class="lede">
          Edit <code>src/routes/index.tsx</code> and save. New files in <code>src/routes</code>{" "}
          become pages.
        </p>
        <div class="actions">
          <button type="button" class="button" onClick={() => setCount((n) => n + 1)}>
            Clicked {count()} {count() === 1 ? "time" : "times"}
          </button>
          <a
            class="button button-secondary"
            href="https://js.ashlarui.com/docs"
            target="_blank"
            rel="noreferrer"
          >
            Read the docs
          </a>
        </div>
      </section>

      <section class="grid" aria-label="Next steps">
        <a class="card" href={paths.about()}>
          <span class="card-kicker">MDX page</span>
          <h2>MDX out of the box</h2>
          <p>
            Markdown files in <code>src/routes</code> compile to Solid routes with build-time syntax
            highlighting.
          </p>
        </a>

        <a
          class="card"
          href="https://js.ashlarui.com/docs/routing/render-modes"
          target="_blank"
          rel="noreferrer"
        >
          <span class="card-kicker">Render modes</span>
          <h2>SSG or SSR per page</h2>
          <p>
            This route uses <code>ssg()</code> to prerender HTML and hydrate. Switch to{" "}
            <code>ssr()</code> to stream on every request.
          </p>
        </a>

        <a
          class="card"
          href="https://js.ashlarui.com/docs/using-with-ai"
          target="_blank"
          rel="noreferrer"
        >
          <span class="card-kicker">AI &amp; agents</span>
          <h2>LLM-ready docs</h2>
          <p>
            Point your coding agent at <code>js.ashlarui.com/llms.txt</code> for Solid 2 and
            AshlarJS docs in Markdown.
          </p>
        </a>
      </section>
    </div>
  );
}
