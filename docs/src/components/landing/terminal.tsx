import type { JSX } from "@solidjs/web";
import { For } from "solid-js";

/*
 * A terminal frame for real `ashlar build` output. Each line is a list of segments so marks and
 * paths can take a tone without parsing ANSI.
 */

export type Tone = "dim" | "ok" | "error" | "path" | "strong" | "plain";
export type Segment = string | [Tone, string];
export type Line = { segments: Segment[]; highlight?: boolean };

const TONE: Record<Tone, string> = {
  dim: "text-muted-foreground",
  ok: "text-success-text",
  error: "text-destructive-text",
  path: "text-info-text",
  strong: "font-semibold text-foreground",
  plain: "",
};

export function Terminal(props: {
  title: string;
  lines: Line[];
  /** Drop the frame's shadow when it sits inside another frame. */
  flat?: boolean;
  class?: string;
}): JSX.Element {
  return (
    <div
      class={`overflow-hidden rounded-2xl bg-card ${props.flat ? "ring-1 ring-[var(--landing-divider)]" : "shadow-[var(--landing-raised)]"} ${props.class ?? ""}`}
    >
      <div class="flex h-9 items-center gap-2 border-b border-[var(--landing-divider)] px-4">
        <span class="size-2.5 rounded-full bg-[var(--landing-divider)]" />
        <span class="size-2.5 rounded-full bg-[var(--landing-divider)]" />
        <span class="size-2.5 rounded-full bg-[var(--landing-divider)]" />
        <span class="ml-2 text-ui-sm text-muted-foreground">{props.title}</span>
      </div>
      <pre class="overflow-x-auto px-1 py-3 font-mono text-[0.75rem] leading-[1.6]">
        <For each={props.lines}>
          {(line) => (
            <div
              class={[
                "rounded-md px-3 whitespace-pre transition-colors duration-quick",
                { "bg-fill-active": !!line.highlight },
              ]}
            >
              <For each={line.segments}>
                {(seg) =>
                  typeof seg === "string" ? seg : <span class={TONE[seg[0]]}>{seg[1]}</span>
                }
              </For>
              {line.segments.length === 0 ? " " : ""}
            </div>
          )}
        </For>
      </pre>
    </div>
  );
}
