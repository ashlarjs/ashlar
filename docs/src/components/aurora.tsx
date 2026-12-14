import type { JSX } from "@solidjs/web";
import { For, omit, onSettled } from "solid-js";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// Copied from AshlarUI (packages/ui/src/components/aurora.tsx at ashlar-ui f557be2), the way its
// registry installs components; cn and reducedMotion are inlined from its lib/.
const cn = (...inputs: Parameters<typeof clsx>) => twMerge(clsx(inputs));

function reducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/*
 * Soft blurred colour clouds that drift slowly behind your content, like a northern-lights sky.
 *
 *   <Aurora class="h-80 rounded-xl"><Hero /></Aurora>
 *
 * Plain DOM and CSS: no canvas, no WebGL. It only animates while on screen, and under reduced motion
 * it holds still.
 */

export type AuroraProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** Up to four CSS colours. Defaults to the first four chart colours. */
  colors?: string[];
  /** Seconds for one drift loop. Default 18. */
  speed?: number;
  /** Blur radius in px. Default 48. */
  blur?: number;
  /** Opacity of the whole field, 0 to 1. Default 0.6. */
  intensity?: number;
};

// Chart colours rather than primary: in the neutral accent, primary is near white or near black.
const DEFAULT_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-3)"];

// Where each cloud sits (left, top, in %) and the loop it drifts along (translate in % of its own size).
const CLOUDS: { at: [number, number]; path: [number, number][] }[] = [
  {
    at: [-10, -25],
    path: [
      [0, 0],
      [18, 12],
      [-6, 24],
      [0, 0],
    ],
  },
  {
    at: [45, -30],
    path: [
      [0, 0],
      [-16, 20],
      [10, 8],
      [0, 0],
    ],
  },
  {
    at: [5, 30],
    path: [
      [0, 0],
      [22, -10],
      [8, -22],
      [0, 0],
    ],
  },
  {
    at: [50, 35],
    path: [
      [0, 0],
      [-20, -14],
      [-4, 10],
      [0, 0],
    ],
  },
];

export function Aurora(props: AuroraProps) {
  const rest = omit(props, "colors", "speed", "blur", "intensity", "class", "style", "children");
  const colors = () => (props.colors?.length ? props.colors : DEFAULT_COLORS).slice(0, 4);
  let root: HTMLDivElement | undefined;
  let field: HTMLDivElement | undefined;

  onSettled(() => {
    if (reducedMotion() || !root || !field) return;
    const duration = Math.max(props.speed ?? 18, 1) * 1000;
    const runs = [...field.children].map((el, i) => {
      const { path } = CLOUDS[i % CLOUDS.length];
      return (el as HTMLElement).animate(
        path.map(([x, y], k) => ({
          transform: `translate(${x}%, ${y}%) scale(${k % 2 ? 1.15 : 1})`,
        })),
        { duration: duration * (1 + i * 0.17), iterations: Infinity, easing: "ease-in-out" },
      );
    });
    if (typeof IntersectionObserver === "undefined") return () => runs.forEach((r) => r.cancel());
    const io = new IntersectionObserver((entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      runs.forEach((r) => (visible ? r.play() : r.pause()));
    });
    io.observe(root);
    return () => {
      io.disconnect();
      runs.forEach((r) => r.cancel());
    };
  });

  return (
    <div
      ref={(el) => (root = el)}
      data-slot="aurora"
      class={cn("relative isolate overflow-hidden", props.class)}
      style={typeof props.style === "object" ? props.style : undefined}
      {...rest}
    >
      <div
        ref={(el) => (field = el)}
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 z-0"
        style={{ filter: `blur(${props.blur ?? 48}px)`, opacity: props.intensity ?? 0.6 }}
      >
        <For each={colors()}>
          {(color, i) => {
            const at = () => CLOUDS[i() % CLOUDS.length].at;
            return (
              <div
                class="absolute rounded-full will-change-transform"
                style={{
                  left: `${at()[0]}%`,
                  top: `${at()[1]}%`,
                  width: "65%",
                  height: "90%",
                  background: `radial-gradient(closest-side, ${color}, transparent)`,
                }}
              />
            );
          }}
        </For>
      </div>
      <div class="relative z-1 h-full">{props.children}</div>
    </div>
  );
}
