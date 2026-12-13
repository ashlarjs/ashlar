import { DOCS } from "../content/docs";

export const prerender = true;

export function GET() {
  const lines = [
    "# AshlarJS playground",
    "",
    "> SolidJS 2 full-stack framework demo with AshlarUI components.",
    "",
    "## Components",
    ...Object.entries(DOCS).map(([slug, d]) => `- [${d.title}](/docs/${slug}.md): ${d.summary}`),
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
