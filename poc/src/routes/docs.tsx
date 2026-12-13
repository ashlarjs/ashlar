import { createSignal, type ParentProps } from "solid-js";

// Layout for /docs/* (paired with the docs/ directory). Its state must survive
// /docs/button -> /docs/calendar and reset only when leaving /docs.
export default function DocsLayout(props: ParentProps) {
  const [pins, setPins] = createSignal(0);
  return (
    <section id="docs-layout">
      <button id="docs-pins" type="button" onClick={() => setPins((p) => p + 1)}>
        docs pins: {pins()}
      </button>
      {props.children}
    </section>
  );
}
