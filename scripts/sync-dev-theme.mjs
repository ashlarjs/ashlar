// Run from the repo root with node scripts/sync-dev-theme.mjs [path/to/globals.css].
// Use the playground's @ashlar-ui/tokens source without shipping Tailwind or
// requiring a sibling checkout when an installed dev server starts.
import { readFileSync, writeFileSync } from "node:fs";

const source = process.argv[2] ?? new URL(
  "../../sidebar-index/ashlar-ui/packages/tokens/styles/globals.css",
  import.meta.url,
);
const css = readFileSync(source, "utf8");
const tokens = [
  "background", "foreground", "muted-foreground", "primary", "primary-foreground",
  "primary-hover", "primary-active", "secondary", "secondary-foreground", "card",
  "shell", "code", "border", "fill-hover", "fill-active", "fill-strong",
  "success", "success-subtle", "success-text", "tag-purple-text", "tag-blue-text",
  "tag-orange-text", "tag-green-text", "shadow-lg", "shadow-xl",
];

function theme(selector, scope, scheme) {
  const block = css.split("\n" + selector + " {")[1]?.split("}")[0];
  const declarations = tokens.map((name) => {
    const value = block?.match(new RegExp("--" + name + ":\\s*([^;]+);"))?.[1];
    if (!value) throw new Error(`Missing ${selector} token --${name} in ${source}`);
    return `  --${name}: ${value};`;
  });
  return `${scope} {\n  color-scheme: ${scheme};\n${declarations.join("\n")}\n}\n`;
}

// Aurora backdrops stay dark and the editor's browser preview stays light.
const output = [
  "/* Generated from @ashlar-ui/tokens by scripts/sync-dev-theme.mjs. */\n",
  theme(".dark", ":root,\n[data-aurora]", "dark"),
  theme(":root", ":root[data-theme=light],\n.preview", "light"),
];
writeFileSync(new URL("../packages/ashlarjs/assets/dev/theme.css", import.meta.url), output.join("\n"));
