import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build as viteBuild } from "vite-plus";
import type { EndpointDefinition } from "./endpoint.ts";
import { renderHeadToString, type HeadConfig } from "./head.ts";
import { localizePath, type I18nConfig } from "./i18n.ts";
import type { RouteDefinition, RouteManifest } from "./router.tsx";

export type PrerenderOptions = {
  /** Project root directory. Default: process.cwd(). */
  root?: string;
  /** Output directory. Default: "dist". */
  outDir?: string;
  /** SSR entry file relative to root. Default: "app/entry-server.tsx". */
  ssrEntry?: string;
  /** Multi-locale config: prerenders every static route across all locales with hreflang links. */
  i18n?: I18nConfig;
  /** Canonical site origin (e.g. "https://ashlarui.com") for hreflang/sitemap. */
  siteUrl?: string;
  /** Emit Cloudflare `_headers` and `404.html`. Default: true. */
  cloudflare?: boolean;
};

type SsrBundle = {
  manifest: RouteManifest;
  renderUrl: (url: string) => Promise<{ html: string; head?: HeadConfig }>;
};

async function collectStaticUrls(manifest: RouteManifest, i18n?: I18nConfig): Promise<string[]> {
  const baseUrls = new Set<string>();

  for (const route of manifest.routes) {
    const mod = await route.load();
    const def = mod.Route as RouteDefinition | undefined;
    const mode = def?.mode ?? (route.isMdx ? "ssg" : "spa");
    if (mode !== "ssg") continue;

    if (!route.pattern.includes("$")) {
      baseUrls.add(route.pattern);
      continue;
    }

    if (def?.staticPaths) {
      const list = await def.staticPaths();
      for (const params of list) {
        let concrete = route.pattern;
        for (const [k, v] of Object.entries(params)) {
          concrete = concrete.replace(`$${k}`, encodeURIComponent(v));
        }
        baseUrls.add(concrete);
      }
    }
  }

  const allUrls = new Set<string>();
  const locales = i18n?.locales?.length ? i18n.locales : [i18n?.defaultLocale ?? "en"];
  for (const base of baseUrls) {
    for (const loc of locales) {
      allUrls.add(localizePath(base, loc, i18n));
    }
  }
  return [...allUrls].sort();
}

async function emitStaticEndpoints(manifest: RouteManifest, outDir: string, siteUrl: string): Promise<string[]> {
  const emitted: string[] = [];
  for (const ep of manifest.endpoints ?? []) {
    const mod = await ep.load();
    const def = (mod.Endpoint ?? mod.default) as EndpointDefinition | undefined;
    if (!def?.get) continue;

    const paramSets: Array<Record<string, string>> = ep.pattern.includes("$")
      ? def.staticPaths
        ? await def.staticPaths()
        : []
      : [{}];

    for (const params of paramSets) {
      let concrete = ep.pattern;
      for (const [k, v] of Object.entries(params)) {
        concrete = concrete.replace(`$${k}`, encodeURIComponent(v));
      }
      const res = await def.get({ params, url: new URL(concrete, siteUrl) });
      const target = path.join(outDir, concrete.replace(/^\//, ""));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, res.body, "utf8");
      emitted.push(concrete);
    }
  }
  return emitted.sort();
}

function injectHtml(template: string, bodyHtml: string, head?: HeadConfig): string {
  let out = template;
  const headTags = renderHeadToString(head);
  if (headTags) {
    if (head?.title) {
      out = out.replace(/<title>[^<]*<\/title>/, "");
    }
    out = out.replace("</head>", `    ${headTags}\n  </head>`);
  }
  out = out.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
  return out;
}

/**
 * Full AshlarJS SSG prerender pipeline powered by Vite+:
 * 1. Client Vite+ production build -> `dist/`
 * 2. SSR Vite+ build -> `dist/.ssr/`
 * 3. Pre-render every SSG route across all configured i18n locales to full SEO HTML
 * 4. Emit static `.ts` endpoints (`llms.txt`, `sitemap.xml`, `docs/*.md`, `r/*.json`)
 * 5. Emit Cloudflare `_headers` and `404.html`
 */
export async function prerenderSite(options: PrerenderOptions = {}) {
  const root = path.resolve(options.root ?? process.cwd());
  const outDir = path.resolve(root, options.outDir ?? "dist");
  const ssrOutDir = path.join(outDir, ".ssr");
  const ssrEntry = path.resolve(root, options.ssrEntry ?? "app/entry-server.tsx");
  const siteUrl = options.siteUrl ?? "https://ashlarui.com";

  const t0 = performance.now();

  await viteBuild({ root, build: { outDir, emptyOutDir: true } });

  await viteBuild({
    root,
    build: {
      ssr: ssrEntry,
      outDir: ssrOutDir,
      emptyOutDir: true,
      rollupOptions: { output: { entryFileNames: "entry-server.mjs" } },
    },
    ssr: { noExternal: ["ashlarjs"] },
  });

  const template = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
  const ssrMod = (await import(pathToFileURL(path.join(ssrOutDir, "entry-server.mjs")).href)) as SsrBundle;
  const urls = await collectStaticUrls(ssrMod.manifest, options.i18n);

  for (const url of urls) {
    const { html, head } = await ssrMod.renderUrl(url);
    const fullHtml = injectHtml(template, html, head);
    const target =
      url === "/"
        ? path.join(outDir, "index.html")
        : path.join(outDir, url.replace(/^\//, ""), "index.html");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, fullHtml, "utf8");
  }

  const emittedEndpoints = await emitStaticEndpoints(ssrMod.manifest, outDir, siteUrl);

  if (options.cloudflare !== false) {
    fs.writeFileSync(
      path.join(outDir, "_headers"),
      `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n`,
      "utf8",
    );
    fs.writeFileSync(path.join(outDir, "404.html"), template, "utf8");
  }

  fs.rmSync(ssrOutDir, { recursive: true, force: true });

  const ms = Math.round(performance.now() - t0);
  console.log(
    `\n✓ AshlarJS prerendered ${urls.length} HTML routes + ${emittedEndpoints.length} static endpoints in ${ms}ms -> ${path.relative(root, outDir)}/`,
  );
  for (const u of urls) console.log(`  • [html] ${u}`);
  for (const e of emittedEndpoints) console.log(`  • [file] ${e}`);
  return { urls, endpoints: emittedEndpoints };
}
