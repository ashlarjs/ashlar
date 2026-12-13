#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";
import { errorBlock, type SourceLocation } from "./errors.ts";
import { prerender } from "./prerender.ts";
import { ashlarVersion, c, error, header, out } from "./term.ts";

const options = {
  "skip-build": { type: "boolean" },
  verbose: { type: "boolean" },
  strict: { type: "boolean" },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean", short: "v" },
} as const;

function help() {
  const cmd = (name: string, text: string) => `    ${c.bold(name.padEnd(22))}${c.dim(text)}`;
  const flag = (name: string, text: string) => `      ${name.padEnd(20)}${c.dim(text)}`;
  out([
    "",
    header(ashlarVersion),
    "",
    `  ${c.dim("Usage")}  ashlar <command> [options]`,
    "",
    `  ${c.dim("Commands")}`,
    cmd("build", "Build client and server, then prerender ssg() pages and endpoints"),
    flag("--skip-build", "Prerender the existing build output"),
    flag("--verbose", "List every route and redirect in the summary"),
    flag("--strict", "Exit with code 1 when the build has warnings"),
    cmd("help", "Show this help"),
    "",
    `  ${c.dim("Dev and preview run through Vite+: vp dev, vp preview.")}`,
    "",
  ]);
}

function fail(message: string): never {
  out(["", error(message), ""]);
  process.exit(1);
}

function locatedError(err: unknown): { title: string; loc: SourceLocation } | null {
  if (!(err instanceof Error)) return null;
  const e = err as Error & {
    id?: string;
    loc?: Partial<SourceLocation>;
    title?: string;
    plugin?: string;
  };
  const file = e.loc?.file ?? e.id?.split("?")[0];
  if (!file || typeof e.loc?.line !== "number" || !path.isAbsolute(file)) return null;
  const message = (e.message.split("\n")[0] ?? "").replace(/^\[plugin [^\]]+\]\s*/, "");
  return {
    title: e.title ?? message,
    loc: { file, line: e.loc.line, column: e.loc.column ?? 1 },
  };
}

try {
  const { values, positionals } = parseArgs({ options, allowPositionals: true, strict: true });
  const [command = "help", ...rest] = positionals;

  if (values.version) {
    out(ashlarVersion);
  } else if (values.help || command === "help") {
    help();
  } else if (rest.length > 0) {
    fail(`Unexpected argument ${c.bold(rest[0]!)}.`);
  } else if (command === "build") {
    const result = await prerender({
      skipBuild: values["skip-build"],
      verbose: values.verbose,
    });
    if (result.failed.length > 0) process.exit(1);
    if (result.warnings.length > 0 && values.strict) process.exit(1);
  } else {
    out(["", error(`Unknown command ${c.bold(command)}.`)]);
    help();
    process.exit(1);
  }
} catch (err) {
  // Errors that point at a file (a route that does not parse, a Vite/Rolldown
  // transform error) print as a block with a code frame.
  const located = locatedError(err);
  if (located) {
    out([...errorBlock(process.cwd(), located), ""]);
    if (process.env.DEBUG && err instanceof Error && err.stack) out(c.dim(err.stack));
    process.exit(1);
  }
  // parseArgs explains unknown flags in its first sentence; our own errors carry an [ashlar] tag.
  const message =
    err instanceof Error
      ? err.message.replace(/^\[ashlar\]\s*/, "").replace(/\. To specify a positional.*$/s, ".")
      : String(err);
  if (process.env.DEBUG && err instanceof Error && err.stack) out(c.dim(err.stack));
  fail(message);
}
