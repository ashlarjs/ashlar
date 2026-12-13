import { createHighlighter, type Highlighter } from "shiki";
import { parse as parseYaml } from "yaml";

export type TocHeading = {
  depth: number;
  id: string;
  text: string;
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function textOf(node: any): string {
  if (!node) return "";
  if (typeof node.value === "string") return node.value;
  if (Array.isArray(node.children)) return node.children.map(textOf).join("");
  return "";
}

/**
 * Remark plugin: attaches slug `id` to every h2–h4 heading and exports `export const toc = [...]`
 * directly from the compiled `.mdx` module.
 */
export function remarkAshlarToc() {
  return (tree: any) => {
    const toc: TocHeading[] = [];
    const seen = new Map<string, number>();

    const walk = (node: any) => {
      if (node.type === "heading" && node.depth >= 2 && node.depth <= 4) {
        const text = textOf(node).trim();
        let id = slugify(text) || "section";
        const count = seen.get(id) ?? 0;
        seen.set(id, count + 1);
        if (count > 0) id = `${id}-${count}`;

        node.data ??= {};
        node.data.hProperties ??= {};
        node.data.hProperties.id = id;
        toc.push({ depth: node.depth, id, text });
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) walk(child);
      }
    };
    walk(tree);

    tree.children.unshift({
      type: "mdxjsEsm",
      value: `export const toc = ${JSON.stringify(toc)};`,
      data: {
        estree: {
          type: "Program",
          sourceType: "module",
          body: [
            {
              type: "ExportNamedDeclaration",
              specifiers: [],
              source: null,
              declaration: {
                type: "VariableDeclaration",
                kind: "const",
                declarations: [
                  {
                    type: "VariableDeclarator",
                    id: { type: "Identifier", name: "toc" },
                    init: {
                      type: "ArrayExpression",
                      elements: toc.map((h) => ({
                        type: "ObjectExpression",
                        properties: [
                          {
                            type: "Property",
                            kind: "init",
                            key: { type: "Identifier", name: "depth" },
                            value: { type: "Literal", value: h.depth },
                          },
                          {
                            type: "Property",
                            kind: "init",
                            key: { type: "Identifier", name: "id" },
                            value: { type: "Literal", value: h.id },
                          },
                          {
                            type: "Property",
                            kind: "init",
                            key: { type: "Identifier", name: "text" },
                            value: { type: "Literal", value: h.text },
                          },
                        ],
                      })),
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    });
  };
}

let highlighterPromise: Promise<Highlighter> | null = null;
function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: ["github-light", "github-dark"],
      langs: ["tsx", "ts", "jsx", "js", "bash", "sh", "json", "css", "html", "md", "mdx"],
    });
  }
  return highlighterPromise;
}

/**
 * Rehype plugin: build-time dual-theme Shiki syntax highlighting for fenced code blocks in `.mdx`.
 * Uses `defaultColor: false` so `.shiki` CSS variables respond cleanly to light/dark mode.
 */
export function rehypeAshlarShiki() {
  return async (tree: any) => {
    const hl = await getHighlighter();
    const loaded = new Set(hl.getLoadedLanguages());

    const walk = (node: any, parent: any, index: number) => {
      if (node.type === "element" && node.tagName === "pre" && Array.isArray(node.children)) {
        const codeNode = node.children.find(
          (c: any) => c.type === "element" && c.tagName === "code",
        );
        if (codeNode) {
          const classes: string[] = Array.isArray(codeNode.properties?.className)
            ? codeNode.properties.className
            : [];
          const langClass = classes.find((c) => typeof c === "string" && c.startsWith("language-"));
          const rawLang = langClass ? langClass.slice("language-".length) : "text";
          const lang = loaded.has(rawLang) ? rawLang : "text";
          const code = textOf(codeNode).replace(/\n$/, "");

          const hast = hl.codeToHast(code, {
            lang,
            themes: { light: "github-light", dark: "github-dark" },
            defaultColor: false,
          });
          const preEl = hast.children[0];
          if (preEl && parent && Array.isArray(parent.children)) {
            parent.children[index] = preEl;
            return;
          }
        }
      }
      if (Array.isArray(node.children)) {
        for (let i = 0; i < node.children.length; i++) {
          walk(node.children[i], node, i);
        }
      }
    };

    walk(tree, null, -1);
  };
}

/**
 * Remark plugin: reads the YAML frontmatter and injects
 * `<MdxHead title=… description=… />` (from `ashlarjs/mdx-head`) at the top of
 * the document, so `.mdx` pages set their own <title> and meta description.
 */
export function remarkAshlarHead() {
  return (tree: any) => {
    const yamlNode = tree.children.find((n: any) => n.type === "yaml");
    if (!yamlNode) return;
    let data: Record<string, unknown> = {};
    try {
      data = (parseYaml(yamlNode.value) as Record<string, unknown>) ?? {};
    } catch {
      return;
    }
    const attrs = (["title", "description"] as const)
      .filter((k) => typeof data[k] === "string" && data[k])
      .map((k) => ({ type: "mdxJsxAttribute", name: k, value: data[k] as string }));
    if (attrs.length === 0) return;

    const local = "_AshlarMdxHead";
    const importNode = {
      type: "mdxjsEsm",
      value: `import { MdxHead as ${local} } from "ashlarjs/mdx-head";`,
      data: {
        estree: {
          type: "Program",
          sourceType: "module",
          body: [
            {
              type: "ImportDeclaration",
              specifiers: [
                {
                  type: "ImportSpecifier",
                  imported: { type: "Identifier", name: "MdxHead" },
                  local: { type: "Identifier", name: local },
                },
              ],
              source: { type: "Literal", value: "ashlarjs/mdx-head" },
            },
          ],
        },
      },
    };
    const element = { type: "mdxJsxFlowElement", name: local, attributes: attrs, children: [] };
    const at = tree.children.indexOf(yamlNode) + 1;
    tree.children.splice(at, 0, importNode, element);
  };
}
