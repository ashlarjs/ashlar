import { Title } from "@solidjs/meta";
import { useSearchParams, type RouteProps } from "@solidjs/router";
import { defineFileRoute } from "@solidjs/router/fs";
import { createMemo } from "solid-js";
import { z } from "zod";

const DOCS: Record<string, string> = { button: "Button", calendar: "Calendar" };

const search = z.object({
  device: z.enum(["fit", "desktop", "tablet", "mobile"]).catch("fit"),
});

async function loadDoc(slug: string) {
  await new Promise((r) => setTimeout(r, 20));
  return { slug, title: DOCS[slug] ?? slug };
}

export const route = defineFileRoute("/docs/:slug", {
  search,
  preload: ({ params }) => loadDoc(params.slug),
});

export default function DocPage(props: RouteProps<typeof route>) {
  const [sp, setSp] = useSearchParams(search as any);
  const doc = createMemo(() => loadDoc(props.params.slug));
  return (
    <article id="page-doc">
      <Title>{`${doc().title} · Docs`}</Title>
      <h1 id="doc-title">{doc().title}</h1>
      <p id="device">device: {String((sp as any).device)}</p>
      <button id="set-tablet" type="button" onClick={() => (setSp as any)({ device: "tablet" })}>
        tablet
      </button>
    </article>
  );
}
