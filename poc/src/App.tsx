import { Title } from "@solidjs/meta";
import { createSignal, Loading } from "solid-js";
import { Router } from "./router";
import { SsgLocationSync } from "./ssg-location-sync";

export default function App() {
  // Root layout state: must survive every navigation (persistence check #4).
  const [ticks, setTicks] = createSignal(0);
  return (
    <>
      <Router>
        {(props) => (
          <>
            <Title>AshlarJS POC</Title>
            <SsgLocationSync />
            <nav>
              <a href="/">Home</a> | <a href="/guide">Guide (mdx)</a> |{" "}
              <a href="/docs/button">Button</a> | <a href="/docs/calendar?device=mobile">Calendar (mobile)</a> |{" "}
              <a href="/nope">404</a>
              <button id="root-ticks" type="button" onClick={() => setTicks((t) => t + 1)}>
                root ticks: {ticks()}
              </button>
            </nav>
            <Loading fallback={<main>Loading…</main>}>{props.children}</Loading>
          </>
        )}
      </Router>
    </>
  );
}
