// Find out why a page failed to prerender.
//
// The production server bundle reports render errors as "Internal Server Error"
// and drops the stack. Rendering the failing URL again through Vite's dev SSR
// keeps the real error: thrown errors come back as they are, and errors a
// <Loading> boundary contained are serialized into the HTML with their stack.
// Vite then maps the stack back to the original source.

import { createServer, type InlineConfig } from "vite-plus";
import { SCAN_ENV } from "./deploy.ts";
import { errorTitle, projectFrame, type SourceLocation } from "./errors.ts";

export type RenderFailure = {
  url: string;
  /** Failures in the same group share one cause: a page's locale copies. */
  group: string;
  kind: "page" | "endpoint";
};

export type Diagnosis = {
  title: string;
  loc: SourceLocation | null;
  /** The failing URLs, for the note under the title. */
  urls: string[];
  kind: RenderFailure["kind"];
};

const ORIGIN = "http://ashlar.prerender";

/** seroval writes errors as `Object.assign(new TypeError("message"),{stack:"..."})`. */
const SERIALIZED_ERROR = /new (\w*Error)\(("(?:[^"\\]|\\.)*")\),\{stack:("(?:[^"\\]|\\.)*")/;

function jsString(literal: string): string | null {
  try {
    return JSON.parse(literal.replace(/\\x([0-9a-fA-F]{2})/g, "\\u00$1")) as string;
  } catch {
    return null;
  }
}

function serializedError(html: string): Error | null {
  const m = SERIALIZED_ERROR.exec(html);
  if (!m) return null;
  const message = jsString(m[2]!);
  const stack = jsString(m[3]!);
  if (message === null) return null;
  const err = new Error(message);
  err.name = m[1]!;
  if (stack) err.stack = stack;
  return err;
}

function setEnv(values: Record<string, string>): () => void {
  const previous = Object.fromEntries(Object.keys(values).map((k) => [k, process.env[k]]));
  Object.assign(process.env, values);
  return () => {
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
}

/** Solid's diagnostics wrap the error: `[CODE] Render error in … boundary — …: TypeError: …`. */
function innerError(message: string): string {
  return /:\s(\w*Error: .*)$/.exec(message)?.[1] ?? message;
}

export async function diagnoseFailures(
  root: string,
  failures: RenderFailure[],
  viteOptions?: InlineConfig,
): Promise<Diagnosis[]> {
  const groups = new Map<string, RenderFailure[]>();
  for (const f of failures) groups.set(f.group, [...(groups.get(f.group) ?? []), f]);

  // `vite build` leaves NODE_ENV=production behind, which would load Solid's
  // production build: it neither serializes the error nor keeps its stack.
  const restore = setEnv({ [SCAN_ENV]: "1", NODE_ENV: "development" });
  const vite = await createServer({
    root,
    mode: "development",
    logLevel: "silent",
    appType: "custom",
    server: { middlewareMode: true, hmr: false, ws: false },
    ...viteOptions,
  }).catch((err: unknown) => {
    restore();
    throw err;
  });

  const results: Diagnosis[] = [];
  try {
    const { handleRequest } = (await vite.ssrLoadModule("virtual:solid-ssr-handler")) as {
      handleRequest: (req: Request, init?: { renderMode?: "async" }) => Promise<Response>;
    };
    for (const group of groups.values()) {
      const first = group[0]!;
      const logged: unknown[] = [];
      const consoleError = console.error;
      const consoleWarn = console.warn;
      console.error = (...args: unknown[]) => void logged.push(...args);
      console.warn = (...args: unknown[]) => void logged.push(...args);

      let err: Error | null = null;
      let status = 500;
      try {
        const res = await handleRequest(new Request(ORIGIN + first.url), { renderMode: "async" });
        status = res.status;
        err = serializedError(await res.text());
      } catch (thrown) {
        err = thrown instanceof Error ? thrown : new Error(String(thrown));
      } finally {
        console.error = consoleError;
        console.warn = consoleWarn;
      }
      err ??= (logged.find((x) => x instanceof Error) as Error | undefined) ?? null;

      let loc: SourceLocation | null = null;
      if (err) {
        vite.ssrFixStacktrace(err);
        loc = projectFrame(err.stack, root);
      }
      const message = logged.find((x): x is string => typeof x === "string");
      results.push({
        title: err
          ? errorTitle(err)
          : message
            ? innerError(message.split("\n")[0]!)
            : `Rendered with status ${status}`,
        loc,
        urls: group.map((f) => f.url),
        kind: first.kind,
      });
    }
  } finally {
    await vite.close();
    restore();
  }
  return results;
}
