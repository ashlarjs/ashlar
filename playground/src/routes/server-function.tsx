import { query } from "@solidjs/router";
import { createSignal, Show } from "solid-js";
import { greet } from "../server/greeting";

const getGreeting = query(async (name: string) => {
  "use server";
  return greet(name);
}, "greeting");

export default function ServerFunctionPage() {
  const [greeting, setGreeting] = createSignal<string>();
  return (
    <div class="flex flex-col gap-3">
      <button
        type="button"
        data-testid="call-server"
        onClick={async () => setGreeting(await getGreeting("Ada"))}
      >
        Call the server
      </button>
      <Show when={greeting()}>{(text) => <p data-testid="greeting">{text()}</p>}</Show>
    </div>
  );
}
