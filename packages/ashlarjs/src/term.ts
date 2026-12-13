// Terminal output shared by the CLI, the build summary and the dev banner.
//
// Monochrome like the brand: weight and dimness carry the hierarchy, and colour
// only marks status (green done, yellow warning, red error) and URLs (cyan).
// Colour comes from node:util styleText, which follows FORCE_COLOR, NO_COLOR and
// whether stdout is a terminal.

import fs from "node:fs";
import path from "node:path";
import { stripVTControlCharacters, styleText } from "node:util";

export const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

function readJson(file: string): Record<string, unknown> | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** An installed package's version, read from the project's node_modules. */
export function versionOf(root: string, pkg: string): string | null {
  const json = readJson(path.join(root, "node_modules", pkg, "package.json"));
  return typeof json?.version === "string" ? json.version : null;
}

export const ashlarVersion =
  (readJson(path.join(PACKAGE_ROOT, "package.json"))?.version as string | undefined) ?? "0.0.0";

type Format = Parameters<typeof styleText>[0];

/** styleText drops the codes when stdout is not a terminal or NO_COLOR is set; FORCE_COLOR wins. */
const style = (format: Format) => (s: string) => styleText(format, s);

export const c = {
  bold: style("bold"),
  dim: style("dim"),
  green: style("green"),
  yellow: style("yellow"),
  red: style("red"),
  cyan: style("cyan"),
};

/** The split-A mark's closest glyph, then status symbols. */
export const sym = {
  mark: "◭",
  ok: "✓",
  warn: "▲",
  error: "✗",
  arrow: "➜",
  step: "◦",
  dot: "·",
};

/** Width on screen, ignoring colour codes. */
export const width = (s: string) => stripVTControlCharacters(s).length;

export const padEnd = (s: string, n: number) => s + " ".repeat(Math.max(0, n - width(s)));
export const padStart = (s: string, n: number) => " ".repeat(Math.max(0, n - width(s))) + s;

/** `◭ AshlarJS v0.1.0 · Solid 2.0.5 · node`, the first line of every command. */
export function header(version: string, meta: string[] = []): string {
  const tail = meta.map((m) => `  ${c.dim(sym.dot)}  ${c.dim(m)}`).join("");
  return `  ${c.bold(sym.mark)} ${c.bold("AshlarJS")} ${c.dim(`v${version}`)}${tail}`;
}

export function bytes(n: number): string {
  if (n < 1000) return `${n} B`;
  if (n < 1000 * 1000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)} kB`;
  return `${(n / 1000 / 1000).toFixed(2)} MB`;
}

export function duration(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)}s`;
}

/** A finished step: `✓ Built client and server   3.21s`. */
export function done(label: string, detail = "", ms?: number): string {
  const right = [detail && c.dim(detail), ms !== undefined && c.dim(duration(ms))]
    .filter(Boolean)
    .join("  ");
  return `  ${c.green(sym.ok)} ${padEnd(label, 26)}${right}`;
}

export function warn(message: string): string {
  return `  ${c.yellow(sym.warn)} ${message}`;
}

export function error(message: string): string {
  return `  ${c.red(sym.error)} ${message}`;
}

export function out(lines: string | string[] = ""): void {
  process.stdout.write((Array.isArray(lines) ? lines.join("\n") : lines) + "\n");
}
