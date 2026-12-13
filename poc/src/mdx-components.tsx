import { Dynamic } from "@solidjs/web";
import type { JSX } from "@solidjs/web";

// MDX compiles Markdown-generated elements to `<_components.h1>`; Solid's compiler
// treats a member-expression tag as a component, so each must be a function.
// (Raw HTML/JSX written in .mdx compiles to plain intrinsics and needs nothing.)
const TAGS = [
  "a", "blockquote", "br", "code", "del", "em", "h1", "h2", "h3", "h4", "h5", "h6",
  "hr", "img", "input", "li", "ol", "p", "pre", "section", "strong", "sup",
  "table", "tbody", "td", "th", "thead", "tr", "ul",
] as const;

const components: Record<string, (p: Record<string, unknown>) => JSX.Element> = Object.fromEntries(
  TAGS.map((tag) => [tag, (p: Record<string, unknown>) => <Dynamic component={tag} {...p} />]),
);

export function useMDXComponents() {
  return components;
}
