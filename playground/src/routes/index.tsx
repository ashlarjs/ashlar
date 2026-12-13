import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { useLocalePath } from "ashlarjs/i18n";
import { paths } from "../router";

export const route = defineFileRoute("/", { info: ssg() });

export default function HomePage() {
  const lp = useLocalePath();
  const cards = [
    {
      title: "Try Calendar + Mobile Query State",
      desc: "Opens /docs/calendar?device=mobile — a prerendered page that still honors the query.",
      href: lp(`${paths.docs("calendar")}?device=mobile`),
    },
    {
      title: "Open Native MDX Route",
      desc: "Compiles guide.mdx straight into SolidJS 2 JSX with live interactive components.",
      href: lp(paths.guide()),
    },
  ];
  return (
    <div class="flex flex-col gap-8">
      <Title>AshlarJS · SolidJS 2 Native Meta-Framework</Title>
      <Meta
        name="description"
        content="SolidJS 2 full-stack & content framework on the official start mode, router and file routes."
      />
      <div>
        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#1c1c1c] px-3 py-1 font-mono text-xs text-neutral-300">
          <span class="size-1.5 rounded-full bg-emerald-400" />
          SolidJS 2.0 · start mode · Standard Schema · MDX
        </span>
        <h1 class="mt-4 text-4xl font-semibold tracking-tight text-white">AshlarJS</h1>
        <p class="mt-3 max-w-2xl text-base leading-relaxed text-neutral-400">
          A SolidJS 2-native full-stack &amp; content framework. Only{" "}
          <code class="font-mono text-xs">.tsx</code>, <code class="font-mono text-xs">.mdx</code>{" "}
          and <code class="font-mono text-xs">.ts</code> endpoints; per-route SSG or SSR; one
          persistent reactive root.
        </p>
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        {cards.map((card) => (
          <a
            href={card.href}
            class="group flex flex-col gap-1.5 rounded-2xl bg-[#1c1c1c] p-5 transition hover:bg-[#232323]"
          >
            <span class="text-sm font-semibold text-white">{card.title} →</span>
            <span class="text-xs leading-relaxed text-neutral-400">{card.desc}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
