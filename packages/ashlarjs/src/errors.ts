// Errors that point at the user's code: a message, the file and line, and a code frame.

import fs from "node:fs";
import path from "node:path";
import { c, sym } from "./term.ts";

export type SourceLocation = { file: string; line: number; column: number };

/** `filesystem-routing` (oxc) parse errors: `Failed to parse <file>:` then `,-[<file>:3:1]`. */
const PARSE_LOC = /,-\[(.+?):(\d+):(\d+)\]/;
const PARSE_MESSAGE = /^\s*x (.+)$/m;

/** A route file that did not parse, read from the parser's message. */
export function parseErrorDetails(err: unknown): { message: string; loc: SourceLocation } | null {
  if (!(err instanceof Error) || !err.message.startsWith("Failed to parse")) return null;
  const loc = PARSE_LOC.exec(err.message);
  if (!loc) return null;
  return {
    message: PARSE_MESSAGE.exec(err.message)?.[1]?.trim() ?? "Syntax error",
    loc: { file: loc[1]!, line: Number(loc[2]), column: Number(loc[3]) },
  };
}

/**
 * The first stack frame in the project's own code: inside `root`, outside
 * node_modules, with module queries (`?pick=default`) stripped.
 */
export function projectFrame(stack: string | undefined, root: string): SourceLocation | null {
  if (!stack) return null;
  // The first frame in the app; failing that, the first outside node_modules (linked
  // workspace source, such as a component library checked out next to the app).
  let outside: SourceLocation | null = null;
  for (const line of stack.split("\n")) {
    const m = /\(?((?:file:\/\/)?\/[^():]+?)(?:\?[^:]*)?:(\d+):(\d+)\)?\s*$/.exec(line.trim());
    if (!m) continue;
    const file = m[1]!.replace(/^file:\/\//, "");
    if (file.includes(`${path.sep}node_modules${path.sep}`)) continue;
    const loc = { file, line: Number(m[2]), column: Number(m[3]) };
    if (file.startsWith(root + path.sep)) return loc;
    outside ??= loc;
  }
  return outside;
}

/** Two lines either side of `loc`, with a caret under the column. */
export function codeFrame(loc: SourceLocation, source?: string): string[] {
  let text = source;
  if (text === undefined) {
    try {
      text = fs.readFileSync(loc.file, "utf8");
    } catch {
      return [];
    }
  }
  const lines = text.split("\n");
  const from = Math.max(1, loc.line - 2);
  const to = Math.min(lines.length, loc.line + 2);
  const gutter = String(to).length;
  const out: string[] = [];
  for (let n = from; n <= to; n++) {
    const code = lines[n - 1] ?? "";
    const num = String(n).padStart(gutter);
    if (n === loc.line) {
      out.push(`${c.red(">")} ${c.dim(`${num} |`)} ${code}`);
      out.push(
        `  ${" ".repeat(gutter)} ${c.dim("|")} ${" ".repeat(Math.max(0, loc.column - 1))}${c.red("^")}`,
      );
    } else out.push(`  ${c.dim(`${num} |`)} ${c.dim(code)}`);
  }
  return out;
}

/**
 * A complete error block:
 *
 *   ✗ TypeError: Cannot read properties of undefined (reading 'text')
 *     src/routes/boom.tsx:8:27  · /boom, /ja/boom
 *     > 8 |   return <h1>{data.title!.text}</h1>;
 */
export function errorBlock(
  root: string,
  error: { title: string; loc?: SourceLocation | null; note?: string },
): string[] {
  const lines = [`  ${c.red(sym.error)} ${c.bold(error.title)}`];
  const where = error.loc
    ? `${path.relative(root, error.loc.file)}:${error.loc.line}:${error.loc.column}`
    : "";
  const detail = [where && c.cyan(where), error.note && c.dim(error.note)].filter(Boolean);
  if (detail.length) lines.push(`    ${detail.join(c.dim(`  ${sym.dot}  `))}`);
  if (error.loc) {
    const frame = codeFrame(error.loc);
    if (frame.length) lines.push("", ...frame.map((l) => `    ${l}`));
  }
  return lines;
}

/** `TypeError: message`, without repeating a name the message already starts with. */
export function errorTitle(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const name = err.name && err.name !== "Error" ? err.name : "Error";
  const first = err.message.split("\n")[0] ?? "";
  return first.startsWith(name) ? first : `${name}: ${first}`;
}
