import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { createSignal } from "solid-js";

// ssg(): `ashlar build` renders this page to HTML ahead of time; it hydrates in the browser.
export const route = defineFileRoute("/", { info: ssg() });

export default function Home() {
  const [count, setCount] = createSignal(0);
  return (
    <section class="hero">
      <h1>__APP_TITLE__</h1>
      <p>
        Edit <code>src/routes/index.tsx</code> and save. New files in <code>src/routes</code> become
        pages.
      </p>
      <button type="button" class="button" onClick={() => setCount((n) => n + 1)}>
        Clicked {count()} {count() === 1 ? "time" : "times"}
      </button>
    </section>
  );
}
