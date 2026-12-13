import { createSignal } from "solid-js";

export function Counter() {
  const [n, setN] = createSignal(0);
  return (
    <button id="mdx-counter" type="button" onClick={() => setN((v) => v + 1)}>
      mdx count: {n()}
    </button>
  );
}
