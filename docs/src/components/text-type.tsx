import type { JSX } from "@solidjs/web";
import { clsx } from "clsx";
import { createSignal, For, omit, onCleanup, onSettled, Show } from "solid-js";
import { twMerge } from "tailwind-merge";

// Copied from AshlarUI (packages/ui/src/components/text-type.tsx); cn and reducedMotion inlined.
const cn = (...inputs: Parameters<typeof clsx>) => twMerge(clsx(inputs));

function reducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export type TextTypeProps = Omit<JSX.HTMLAttributes<HTMLSpanElement>, "children"> & {
  text: string | string[];
  speed?: number;
  deleteSpeed?: number;
  hold?: number;
  loop?: boolean;
  delay?: number;
  punctuationPause?: number;
  trigger?: "mount" | "view";
  caret?: boolean;
  srText?: string;
  onDone?: () => void;
};

const graphemes = (text: string) => {
  const Seg = (
    Intl as unknown as {
      Segmenter?: new (
        l?: string,
        o?: { granularity: string },
      ) => { segment: (t: string) => Iterable<{ segment: string }> };
    }
  ).Segmenter;
  return Seg
    ? Array.from(new Seg(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment)
    : Array.from(text);
};

export function TextType(props: TextTypeProps) {
  const rest = omit(
    props,
    "text",
    "speed",
    "deleteSpeed",
    "hold",
    "loop",
    "delay",
    "punctuationPause",
    "trigger",
    "caret",
    "srText",
    "onDone",
    "class",
  );
  const lines = () => (Array.isArray(props.text) ? props.text : [props.text]);
  const [shown, setShown] = createSignal("", { ownedWrite: true });
  const [typing, setTyping] = createSignal(false, { ownedWrite: true });
  let root: HTMLSpanElement | undefined;
  let caretEl: HTMLSpanElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame: number | undefined;
  let idle: number | undefined;
  let blink: Animation | undefined;
  onCleanup(() => {
    clearTimeout(timer);
    if (frame !== undefined) cancelAnimationFrame(frame);
    if (idle !== undefined) cancelIdleCallback(idle);
    blink?.cancel();
  });

  const setBusy = (busy: boolean) => {
    setTyping(busy);
    if (!blink) return;
    if (busy) {
      blink.pause();
      blink.currentTime = 0;
    } else blink.play();
  };

  const run = () => {
    const all = lines();
    if (reducedMotion()) {
      setShown(all[0] ?? "");
      props.onDone?.();
      return;
    }
    const loop = props.loop ?? all.length > 1;
    let line = 0;
    let parts = graphemes(all[0] ?? "");
    let at = 0;
    const later = (fn: () => void, ms: number) => (timer = setTimeout(fn, ms));
    const type = () => {
      setBusy(true);
      const speed = props.speed ?? 45;
      const pause = props.punctuationPause ?? 4;
      const due: number[] = [];
      for (let i = 0, t = 0; i < parts.length; i++) {
        due.push(t);
        t += speed * (/[.,!?;:]/.test(parts[i]) ? pause : 1);
      }
      let from: number | undefined;
      const tick = (now: number) => {
        from ??= now;
        let n = at;
        while (n < parts.length && due[n] <= now - from) n++;
        if (n !== at) setShown(parts.slice(0, (at = n)).join(""));
        if (at < parts.length) return void (frame = requestAnimationFrame(tick));
        setBusy(false);
        if (line === all.length - 1 && !loop) return props.onDone?.();
        later(erase, props.hold ?? 1800);
      };
      frame = requestAnimationFrame(tick);
    };
    const erase = () => {
      setBusy(true);
      if (at > 0) {
        at--;
        setShown(parts.slice(0, at).join(""));
        return later(erase, props.deleteSpeed ?? 22);
      }
      line = (line + 1) % all.length;
      parts = graphemes(all[line]);
      later(type, 320);
    };
    const start = () => {
      if (typeof requestIdleCallback === "undefined") return type();
      idle = requestIdleCallback(type, { timeout: 1500 });
    };
    timer = setTimeout(start, props.delay ?? 0);
  };

  onSettled(() => {
    if (caretEl && !reducedMotion())
      blink = caretEl.animate(
        [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }],
        { duration: 1060, iterations: Infinity },
      );
    if (props.trigger !== "view" || typeof IntersectionObserver === "undefined" || !root)
      return run();
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        run();
      }
    });
    io.observe(root);
    return () => io.disconnect();
  });

  return (
    <span
      ref={(el) => (root = el)}
      data-slot="text-type"
      class={cn("relative inline-grid align-bottom", props.class)}
      {...rest}
    >
      <span class="sr-only">{props.srText ?? lines().join(" ")}</span>
      <For each={lines()}>
        {(line) => (
          <span aria-hidden="true" class="invisible col-start-1 row-start-1 whitespace-pre-wrap">
            {line}
            <span class="inline-block w-[0.08em]" />
          </span>
        )}
      </For>
      <span
        aria-hidden="true"
        data-slot="text-type-visible"
        class="col-start-1 row-start-1 whitespace-pre-wrap"
      >
        {shown()}
        <Show when={props.caret !== false}>
          <span
            ref={(el) => (caretEl = el)}
            data-slot="text-type-caret"
            data-typing={typing() ? "" : undefined}
            class="relative -bottom-[0.1em] ms-[0.04em] inline-block h-[1em] w-[0.08em] rounded-full bg-current"
          />
        </Show>
      </span>
    </span>
  );
}
