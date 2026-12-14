// Read .md/.mdx files as data, without compiling them: frontmatter, headings
// (with the ids the rendered page gives them) and the Markdown body. For
// navigation, search indexes, llms.txt and Markdown twins of pages, built in
// Node at dev and build time.

import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import type { TocHeading } from "./mdx.ts";
import { createSlugger } from "./slug.ts";

export { slugify } from "./slug.ts";

export type ContentPage = {
  /** Absolute path. */
  file: string;
  frontmatter: Record<string, unknown>;
  /** h2–h4, as the page's `toc` export has them. */
  toc: TocHeading[];
  /** The Markdown after the frontmatter, without MDX import/export lines. */
  body: string;
};

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** Heading text as Markdown renders it: inline code, links and emphasis reduced to their text. */
function inlineText(markdown: string): string {
  return markdown
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\{[^}]*\}/g, "")
    .replace(/(\*\*|__|\*|_|~~)(.+?)\1/g, "$2")
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, "$1")
    .trim();
}

export function parseContent(source: string, file = ""): ContentPage {
  const match = FRONTMATTER.exec(source);
  let frontmatter: Record<string, unknown> = {};
  if (match) {
    try {
      frontmatter = (parseYaml(match[1]!) as Record<string, unknown>) ?? {};
    } catch (err) {
      throw new Error(`Invalid frontmatter in ${file || "content"}: ${(err as Error).message}`);
    }
  }
  const rest = match ? source.slice(match[0].length) : source;

  const toc: TocHeading[] = [];
  const slug = createSlugger();
  const body: string[] = [];
  let fence: string | null = null;
  // Inside an MDX import/export block: it runs to the next blank line.
  let esm = false;
  for (const line of rest.split(/\r?\n/)) {
    if (esm) {
      if (line.trim() === "") esm = false;
      continue;
    }
    const fenceMark = /^\s*(```+|~~~+)/.exec(line)?.[1];
    if (fence) {
      if (fenceMark && fenceMark[0] === fence[0] && fenceMark.length >= fence.length) fence = null;
      body.push(line);
      continue;
    }
    if (fenceMark) {
      fence = fenceMark;
      body.push(line);
      continue;
    }
    // MDX module blocks (import/export, to the next blank line) are code, not content.
    if (/^(import|export)\s/.test(line)) {
      esm = true;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      const depth = heading[1]!.length;
      const text = inlineText(heading[2]!);
      if (depth >= 2 && depth <= 4) toc.push({ depth, id: slug(text), text });
    }
    body.push(line);
  }
  return { file, frontmatter, toc, body: body.join("\n").replace(/^\n+/, "").trimEnd() + "\n" };
}

export function readContent(file: string): ContentPage {
  return parseContent(fs.readFileSync(file, "utf8"), path.resolve(file));
}

/** Every .md/.mdx file under `dir`, sorted by path. */
export function listContent(dir: string, extensions = [".mdx", ".md"]): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  const walk = (d: string) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const file = path.join(d, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (extensions.some((ext) => entry.name.endsWith(ext))) out.push(file);
    }
  };
  walk(dir);
  return out.sort();
}
