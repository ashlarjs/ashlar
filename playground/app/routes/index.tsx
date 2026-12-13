import { defineRoute, Link } from "ashlarjs";

export const Route = defineRoute({
  mode: "ssg",
  head: () => ({
    title: "AshlarJS · SolidJS 2 Native Meta-Framework",
    description: "Vite+ powered SolidJS 2 full-stack & content framework with Standard Schema search state and native MDX.",
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <div class="flex flex-col gap-8">
      <div>
        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#1c1c1c] px-3 py-1 font-mono text-xs text-neutral-300">
          <span class="size-1.5 rounded-full bg-emerald-400" />
          SolidJS 2.0 · Vite 8 · Standard Schema · MDX
        </span>
        <h1 class="mt-4 text-4xl font-semibold tracking-tight text-white">AshlarJS</h1>
        <p class="mt-3 max-w-2xl text-base leading-relaxed text-neutral-400">
          A SolidJS 2-native full-stack &amp; content framework. Zero custom template syntax — only{" "}
          <code class="rounded bg-white/8 px-1.5 py-0.5 font-mono text-xs text-white">.tsx</code> and{" "}
          <code class="rounded bg-white/8 px-1.5 py-0.5 font-mono text-xs text-white">.mdx</code>, one persistent
          reactive root, built-in hover preloading, SWR query cache, and Standard Schema URL search state.
        </p>
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        {[
          {
            title: "Try Calendar + Mobile Query State",
            desc: "Opens /docs/calendar?device=mobile&view=preview — refresh keeps exact state.",
            to: "/docs/$slug" as const,
            params: { slug: "calendar" },
            search: { device: "mobile" },
          },
          {
            title: "Open Native MDX Route",
            desc: "Compiles guide.mdx straight into SolidJS 2 JSX with live interactive components.",
            to: "/guide" as const,
            params: undefined,
            search: undefined,
          },
        ].map((card) => (
          <Link
            to={card.to}
            params={card.params}
            search={card.search}
            class="group flex flex-col gap-1.5 rounded-2xl bg-[#1c1c1c] p-5 transition hover:bg-[#232323]"
          >
            <span class="text-sm font-semibold text-white">{card.title} →</span>
            <span class="text-xs leading-relaxed text-neutral-400">{card.desc}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
