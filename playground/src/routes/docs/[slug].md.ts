import type { APIEvent } from "filesystem-routing/api";
import { endpointParams } from "ashlarjs";
import { DOCS } from "../../content/docs";

export const staticPaths = () => Object.keys(DOCS).map((slug) => ({ slug }));

export function GET(event: APIEvent) {
  const { slug } = endpointParams(event.params);
  const doc = slug ? DOCS[slug] : undefined;
  if (!doc) return new Response("Not found\n", { status: 404 });
  const body = `# ${doc.title}\n\n${doc.summary}\n\n\`\`\`tsx\n${doc.code}\n\`\`\`\n`;
  return new Response(body, { headers: { "content-type": "text/markdown; charset=utf-8" } });
}
