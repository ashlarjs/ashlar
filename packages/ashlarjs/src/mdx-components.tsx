import { Dynamic, type JSX } from "@solidjs/web";

/**
 * MDX provider (wired by the `ashlar()` preset as `providerImportSource`).
 *
 * MDX compiles Markdown-generated elements to `<_components.h1>` with
 * `_components.h1 === "h1"`; Solid's compiler treats any member-expression tag
 * as a component and would call `createComponent("h1")`. Every Markdown/GFM
 * intrinsic therefore has to be a function. Raw HTML/JSX written in `.mdx`
 * compiles to plain intrinsics and needs nothing here.
 */
const TAGS = [
  "a",
  "blockquote",
  "br",
  "code",
  "del",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "img",
  "input",
  "li",
  "ol",
  "p",
  "pre",
  "section",
  "span",
  "strong",
  "sup",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "ul",
] as const;

type Intrinsic = (props: Record<string, unknown>) => JSX.Element;

const components: Record<string, Intrinsic> = Object.fromEntries(
  TAGS.map((tag) => [
    tag,
    (props: Record<string, unknown>) => <Dynamic component={tag} {...props} />,
  ]),
);

export function useMDXComponents(): Record<string, Intrinsic> {
  return components;
}
