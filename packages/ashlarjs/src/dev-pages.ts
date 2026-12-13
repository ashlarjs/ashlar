// The dev server's own pages: the welcome page at "/" and the /__ashlar overview.
// Visual language follows the AshlarUI docs site: Onest, monochrome tokens,
// borderless tonal surfaces (shell / card), an inverted primary button, mono
// section labels, and a large two-tone headline.

import type { DeployTarget } from "./deploy.ts";
import type { I18nConfig } from "./i18n-core.ts";
import type { Redirect } from "./redirects.ts";

export type DevPluginOptions = {
  routesDir: string;
  extensions: string[];
  deploy: DeployTarget;
  i18n: I18nConfig | null;
  redirects: Redirect[];
  siteUrl: string | null;
};

export type RouteKind = "page" | "layout" | "endpoint" | "not-found";

export type RouteRow = {
  url: string;
  kind: RouteKind;
  render: string;
  file: string;
  linkable: boolean;
};

export type PageContext = {
  overviewPath: string;
  ashlarVersion: string;
  versions: Array<[name: string, version: string]>;
  mark: (size: number) => string;
  rows: RouteRow[];
  options: DevPluginOptions;
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------------------------------------------------------------------------
// Tokens (AshlarUI neutral theme)

const LIGHT = `--background:oklch(100% 0 0);--foreground:oklch(10% 0 0);--muted-foreground:oklch(51% 0 0);
--shell:oklch(97.6% 0 0);--card:oklch(100% 0 0);--fill:oklch(10% 0 0 / .04);--fill-strong:oklch(10% 0 0 / .08);
--primary:oklch(10% 0 0);--primary-foreground:oklch(100% 0 0);--line:oklch(10% 0 0 / .06);--success:oklch(58% .15 155);
--shadow-surface:0 1px 2px oklch(0% 0 0 / .05),0 10px 30px -12px oklch(0% 0 0 / .12);`;

const DARK = `--background:oklch(14.5% 0 0);--foreground:oklch(98.5% 0 0);--muted-foreground:oklch(70% 0 0);
--shell:oklch(18% 0 0);--card:oklch(22.5% 0 0);--fill:oklch(98.5% 0 0 / .06);--fill-strong:oklch(98.5% 0 0 / .1);
--primary:oklch(98.5% 0 0);--primary-foreground:oklch(10% 0 0);--line:oklch(98.5% 0 0 / .06);--success:oklch(72% .16 155);
--shadow-surface:0 1px 2px oklch(0% 0 0 / .4),0 12px 32px -12px oklch(0% 0 0 / .6);`;

const STYLE = `
:root{color-scheme:light;${LIGHT}
--font-sans:"Onest Variable","Onest",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,"PingFang TC","Hiragino Sans",sans-serif;
--font-mono:"Maple Mono",ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace}
:root[data-theme=dark]{color-scheme:dark;${DARK}}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;${DARK}}}
*{box-sizing:border-box}
html{background:var(--background);color:var(--foreground);font-family:var(--font-sans);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
body{margin:0}a{color:inherit;text-decoration:none}
::selection{background:var(--fill-strong)}
.rail{max-width:80rem;margin:0 auto;padding:0 20px}
@media (min-width:640px){.rail{padding:0 32px}}@media (min-width:1024px){.rail{padding:0 48px}}
.mono{font-family:var(--font-mono)}.muted{color:var(--muted-foreground)}

/* nav */
.nav{position:sticky;top:0;z-index:10;background:color-mix(in oklch,var(--background) 82%,transparent);backdrop-filter:blur(12px)}
.nav .rail{display:flex;align-items:center;justify-content:space-between;height:56px}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px;letter-spacing:-.02em}
.brand .ver{font:500 12px var(--font-mono);color:var(--muted-foreground);letter-spacing:0}
.nav-right{display:flex;align-items:center;gap:6px}
.ghost{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 10px;border-radius:10px;font-size:14px;color:var(--muted-foreground);transition:background .15s,color .15s;background:none;border:0;cursor:pointer;font-family:inherit}
.ghost:hover{background:var(--fill);color:var(--foreground)}
.icon-btn{width:32px;padding:0;justify-content:center}
@media (max-width:639px){.nav .status{display:none}}

/* atoms */
.pill{display:inline-flex;align-items:center;gap:8px;border-radius:999px;background:color-mix(in oklch,var(--fill) 100%,transparent);padding:4px 12px 4px 4px;font-size:12px;font-weight:500;color:var(--muted-foreground)}
.badge{display:inline-flex;align-items:center;gap:6px;border-radius:999px;background:var(--background);color:var(--foreground);padding:2px 8px;font-size:11.5px;font-weight:600;box-shadow:var(--shadow-surface)}
.dot{width:6px;height:6px;border-radius:50%;background:var(--success)}
.dot.live{box-shadow:0 0 0 3px color-mix(in oklch,var(--success) 28%,transparent);animation:pulse 2.4s ease-in-out infinite}
@keyframes pulse{50%{box-shadow:0 0 0 5px color-mix(in oklch,var(--success) 10%,transparent)}}
@media (prefers-reduced-motion:reduce){.dot.live{animation:none}}
.btn{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;border-radius:10px;font-size:15px;font-weight:500;transition:opacity .15s,background .15s}
.btn svg{transition:transform .15s}.btn:hover svg{transform:translateX(2px)}
.btn-primary{background:var(--primary);color:var(--primary-foreground)}.btn-primary:hover{opacity:.88}
.btn-secondary{background:var(--fill);color:var(--foreground)}.btn-secondary:hover{background:var(--fill-strong)}
.label{font:500 11px var(--font-mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted-foreground)}
.copy{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;border:0;background:none;color:var(--muted-foreground);cursor:pointer}
.copy:hover{background:var(--fill);color:var(--foreground)}
.copy .ok{display:none}.copy[data-done] .ok{display:block}.copy[data-done] .cp{display:none}

/* hero */
.hero{padding-block:72px 56px;text-align:center;display:flex;flex-direction:column;align-items:center}
@media (min-width:1024px){.hero{padding-block:96px 72px}}
h1{margin:24px 0 0;font-size:clamp(2.35rem,5.4vw,4.75rem);line-height:1.02;font-weight:600;letter-spacing:-.045em;text-wrap:balance;max-width:15ch}
h1 .second{display:block;color:var(--muted-foreground)}
.lede{margin:20px 0 0;max-width:36rem;font-size:18px;line-height:1.6;color:var(--muted-foreground);text-wrap:pretty}
.lede code,.cell code,p code{font-family:var(--font-mono);font-size:.86em;background:var(--fill);padding:1px 6px;border-radius:6px;color:var(--foreground)}
.ctas{margin-top:28px;display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.cmd{margin-top:20px;width:100%;max-width:36rem;display:flex;align-items:center;gap:10px;background:color-mix(in oklch,var(--fill) 100%,transparent);border-radius:12px;padding:8px 8px 8px 16px;text-align:start;font:14px var(--font-mono)}
.cmd span.p{color:var(--muted-foreground)}.cmd code{flex:1;overflow:auto;white-space:nowrap}

/* bento */
.stats{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
@media (min-width:640px){.stats{grid-template-columns:repeat(4,1fr)}}
.stat{border-radius:16px;background:var(--shell);padding:16px 20px}
:root[data-theme=dark] .stat,:root[data-theme=dark] .tile{background:color-mix(in oklch,var(--card) 75%,transparent)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .stat,:root:not([data-theme=light]) .tile{background:color-mix(in oklch,var(--card) 75%,transparent)}}
.stat b{display:block;font:600 24px var(--font-mono);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.stat span{display:block;margin-top:4px;font-size:12.5px;color:var(--muted-foreground)}
section.block{padding-block:64px}@media (min-width:1024px){section.block{padding-block:88px}}
h2{margin:8px 0 0;font-size:clamp(1.5rem,2.6vw,2.35rem);line-height:1.1;font-weight:600;letter-spacing:-.035em;text-wrap:balance}
.block-lede{margin:10px 0 0;max-width:36rem;font-size:16px;line-height:1.6;color:var(--muted-foreground)}
.grid12{margin-top:32px;display:grid;gap:14px}
@media (min-width:1024px){.grid12{grid-template-columns:repeat(12,1fr)}.span8{grid-column:span 8}.span4{grid-column:span 4}}
.shell{border-radius:16px;background:var(--shell);padding:10px}@media (min-width:640px){.shell{padding:14px}}
.surface{border-radius:12px;background:var(--background);box-shadow:var(--shadow-surface);overflow:hidden}
.surface-head{display:flex;align-items:center;justify-content:space-between;padding:10px 12px 10px 16px;font:12.5px var(--font-mono);color:var(--muted-foreground)}
.surface-head .file{display:flex;align-items:center;gap:8px;color:var(--foreground)}
pre{margin:0;padding:6px 20px 22px;overflow:auto;font:13.5px/1.75 var(--font-mono)}
pre .k{color:var(--muted-foreground)}pre .s{color:var(--foreground)}pre .t{color:color-mix(in oklch,var(--foreground) 82%,var(--muted-foreground))}pre .c{color:var(--muted-foreground);font-style:italic}
.tile{border-radius:16px;background:var(--shell);padding:20px;display:flex;flex-direction:column}
.tile h3{margin:0;font:500 11px var(--font-mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted-foreground)}
.checks{list-style:none;margin:16px 0 0;padding:0;display:grid;gap:12px}
.checks li{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;line-height:1.45}
.checks li small{display:block;font-size:13px;color:var(--muted-foreground)}
.checks svg{flex:none;margin-top:2px;color:var(--success)}
.routes{margin-top:32px;display:grid;gap:12px}
@media (min-width:640px){.routes{grid-template-columns:repeat(2,1fr)}}@media (min-width:1024px){.routes{grid-template-columns:repeat(3,1fr)}}
.cell{border-radius:16px;background:var(--shell);padding:16px 18px;transition:background .15s}
.cell:hover{background:var(--fill-strong)}
.cell .path{display:flex;align-items:center;gap:8px;font:13px var(--font-mono);flex-wrap:wrap}
.cell .path .to{color:var(--muted-foreground)}
.cell p{margin:6px 0 0;font-size:13.5px;color:var(--muted-foreground);line-height:1.5}

/* tables (overview) */
table{width:100%;border-collapse:collapse;font-size:14px}
th{text-align:start;font:500 11px var(--font-mono);letter-spacing:.12em;text-transform:uppercase;color:var(--muted-foreground);padding:14px 16px 10px}
td{padding:11px 16px;border-top:1px solid var(--line);vertical-align:middle}
td.m{font:13px var(--font-mono)}td.f{font:12.5px var(--font-mono);color:var(--muted-foreground)}
td a{text-decoration:underline;text-decoration-color:var(--fill-strong);text-underline-offset:3px}td a:hover{text-decoration-color:currentColor}
.tag{display:inline-flex;align-items:center;gap:6px;border-radius:999px;background:var(--fill);padding:2px 9px;font-size:12px;font-weight:500;color:var(--muted-foreground);white-space:nowrap}
.tag .dot{width:5px;height:5px}.tag.neutral .dot{background:var(--muted-foreground)}
.scroll{overflow-x:auto}
.kv{display:grid;grid-template-columns:minmax(120px,max-content) 1fr}
.kv div{padding:11px 16px;font-size:14px;border-top:1px solid var(--line)}
.kv div:nth-child(-n+2){border-top:0}.kv div:nth-child(odd){color:var(--muted-foreground)}
.kv .v{font-family:var(--font-mono);font-size:13px}
.two{display:grid;gap:14px;margin-top:14px}@media (min-width:1024px){.two{grid-template-columns:1fr 1fr}}
.page-head{padding-block:56px 32px}@media (min-width:1024px){.page-head{padding-block:72px 40px}}
.page-head h1{max-width:none;font-size:clamp(2rem,4vw,3.25rem);margin-top:10px}
footer{padding-block:40px 56px;font-size:13px;color:var(--muted-foreground);display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between}
`;

// ---------------------------------------------------------------------------
// Icons (lucide geometry, 24 grid)

const icon = (d: string, size = 16) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ARROW_RIGHT = '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>';
const ARROW_DOWN = '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>';
const ARROW_UP_RIGHT = '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>';
const COPY =
  '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
const CHECK = '<path d="M20 6 9 17l-5-5"/>';
const CONTRAST = '<circle cx="12" cy="12" r="10"/><path d="M12 18a6 6 0 0 0 0-12v12z"/>';
const FILE =
  '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>';
const CHECK_CIRCLE = '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>';

function copyButton(text: string, label: string) {
  return `<button class="copy" type="button" data-copy="${esc(text)}" aria-label="${esc(label)}"><span class="cp">${icon(COPY, 14)}</span><span class="ok">${icon(CHECK, 14)}</span></button>`;
}

// ---------------------------------------------------------------------------
// Shell

const HEAD_SCRIPT = `(()=>{try{const t=localStorage.getItem("ashlar-dev-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}})()`;

const BODY_SCRIPT = `
document.addEventListener("click",(e)=>{
  const copy=e.target.closest("[data-copy]");
  if(copy){navigator.clipboard?.writeText(copy.dataset.copy).then(()=>{copy.dataset.done="";setTimeout(()=>delete copy.dataset.done,1400)});return}
  if(e.target.closest("[data-theme-toggle]")){
    const root=document.documentElement;
    const dark=root.dataset.theme?root.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme=dark?"light":"dark";
    try{localStorage.setItem("ashlar-dev-theme",root.dataset.theme)}catch{}
  }
});`;

function layout(ctx: PageContext, title: string, main: string) {
  const solid = ctx.versions.find(([n]) => n === "solid-js")?.[1];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><script>${HEAD_SCRIPT}</script><style>${STYLE}</style></head><body>
<header class="nav"><div class="rail">
<a class="brand" href="/">${ctx.mark(22)}<span>AshlarJS</span><span class="ver">v${esc(ctx.ashlarVersion)}</span></a>
<div class="nav-right">
<a class="ghost" href="${ctx.overviewPath}">Overview</a>
<button class="ghost icon-btn" type="button" data-theme-toggle aria-label="Toggle theme">${icon(CONTRAST)}</button>
<span class="pill status" style="padding:4px 12px;margin-inline-start:4px"><span class="dot live"></span>Dev server${solid ? ` · Solid ${esc(solid)}` : ""}</span>
</div></div></header>
<main>${main}</main>
<div class="rail"><footer><span>Served by the AshlarJS dev server. Nothing on this page ships in a build.</span><span class="mono">ashlarjs ${esc(ctx.ashlarVersion)}</span></footer></div>
<script>${BODY_SCRIPT}</script></body></html>`;
}

function stats(ctx: PageContext) {
  const { rows, options } = ctx;
  const count = (kind: RouteKind) => rows.filter((r) => r.kind === kind).length;
  const pages = count("page");
  const endpoints = count("endpoint");
  const locales = options.i18n?.locales.length ?? 1;
  const items: Array<[string, string]> = [
    [String(pages), pages === 1 ? "page route" : "page routes"],
    [String(endpoints), endpoints === 1 ? "endpoint" : "endpoints"],
    [String(locales), options.i18n ? `locales · ${options.i18n.defaultLocale} default` : "locale"],
    [options.deploy, "deploy target"],
  ];
  return `<div class="stats">${items.map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div>`;
}

// ---------------------------------------------------------------------------
// Welcome page

const SNIPPET_TEXT = `import { Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";

export const route = defineFileRoute("/", { info: ssg() });

export default function Home() {
  return (
    <main>
      <Title>Home</Title>
      <h1>Hello from AshlarJS</h1>
    </main>
  );
}
`;

const SNIPPET_HTML = `<span class="k">import</span> { Title } <span class="k">from</span> <span class="s">"@solidjs/meta"</span>;
<span class="k">import</span> { defineFileRoute } <span class="k">from</span> <span class="s">"@solidjs/router/fs"</span>;
<span class="k">import</span> { ssg } <span class="k">from</span> <span class="s">"ashlarjs"</span>;

<span class="c">// Prerendered at build time; drop info for per-request SSR.</span>
<span class="k">export const</span> route = defineFileRoute(<span class="s">"/"</span>, { info: ssg() });

<span class="k">export default function</span> Home() {
  <span class="k">return</span> (
    <span class="t">&lt;main&gt;</span>
      <span class="t">&lt;Title&gt;</span>Home<span class="t">&lt;/Title&gt;</span>
      <span class="t">&lt;h1&gt;</span>Hello from AshlarJS<span class="t">&lt;/h1&gt;</span>
    <span class="t">&lt;/main&gt;</span>
  );
}`;

const FEATURES: Array<[string, string]> = [
  [
    "Streaming SSR, then hydration",
    "The same component renders on the server and wakes up in the browser.",
  ],
  ["Prerendered with ssg()", "ashlar build writes it to static HTML, per locale."],
  ["Head tags from @solidjs/meta", "Title, meta and links, deduplicated across layouts."],
  ["Hot reload on save", "Edit the file and this tab updates in place."],
];

const CONVENTIONS: Array<[file: string, url: string, note: string]> = [
  ["about.tsx", "/about", "A page. Its default export is the component."],
  ["blog/[slug].tsx", "/blog/:slug", "A dynamic segment, read with useParams()."],
  ["docs.tsx + docs/", "/docs/*", "A layout that wraps every page under docs/."],
  ["guide.mdx", "/guide", "An MDX page: frontmatter, Shiki, a table of contents."],
  ["llms.txt.ts", "/llms.txt", "An endpoint. Export GET and return a Response."],
  ["[...404].tsx", "*", "The not-found page, answered with status 404."],
];

export function welcomePage(ctx: PageContext): string {
  const dir = ctx.options.routesDir.replace(/^\.\//, "").replace(/\/$/, "");
  const file = `${dir}/index.tsx`;
  const command = `mkdir -p ${dir} && touch ${file}`;
  const main = `
<section class="rail hero">
  <a class="pill" href="${ctx.overviewPath}"><span class="badge"><span class="dot live"></span>Ready</span>Dev server is up · ${esc(ctx.options.deploy)} target${icon(ARROW_RIGHT, 12)}</a>
  <h1>Your app is live.<span class="second">Give it a front page.</span></h1>
  <p class="lede">Nothing renders <code>/</code> yet, so the dev server shows this page in its place. Add a route for it and your page takes over, streamed and hydrated, with hot reload.</p>
  <div class="ctas">
    <a class="btn btn-primary" href="#first-page">Create your first page ${icon(ARROW_DOWN)}</a>
    <a class="btn btn-secondary" href="${ctx.overviewPath}">Open dev overview ${icon(ARROW_UP_RIGHT)}</a>
  </div>
  <div class="cmd"><span class="p">$</span><code>${esc(command)}</code>${copyButton(command, "Copy command")}</div>
</section>
<section class="rail">${stats(ctx)}</section>

<section class="rail block" id="first-page">
  <span class="label">01 / First page</span>
  <h2>One file, and <span class="mono" style="font-size:.86em;letter-spacing:-.02em">/</span> is yours.</h2>
  <p class="block-lede">Save this as <code>${esc(file)}</code>. The router picks it up from the file name, and this page steps aside.</p>
  <div class="grid12">
    <div class="shell span8"><div class="surface">
      <div class="surface-head"><span class="file">${icon(FILE, 14)}${esc(file)}</span>${copyButton(SNIPPET_TEXT, "Copy code")}</div>
      <pre>${SNIPPET_HTML}</pre>
    </div></div>
    <div class="tile span4">
      <h3>What the page gets</h3>
      <ul class="checks">${FEATURES.map(([t, d]) => `<li>${icon(CHECK_CIRCLE)}<span>${esc(t)}<small>${esc(d)}</small></span></li>`).join("")}</ul>
    </div>
  </div>
</section>

<section class="rail block" style="padding-block-start:0">
  <span class="label">02 / File routes</span>
  <h2>The folder is the router.</h2>
  <p class="block-lede">Every file under <code>${esc(dir)}</code> is a route. Names map to URLs; brackets make parameters.</p>
  <div class="routes">${CONVENTIONS.map(
    ([f, url, note]) =>
      `<div class="cell"><div class="path"><span>${esc(f)}</span><span class="to">${icon(ARROW_RIGHT, 12)}</span><span class="to">${esc(url)}</span></div><p>${esc(note)}</p></div>`,
  ).join("")}</div>
</section>`;
  return layout(ctx, "Welcome to AshlarJS", main);
}

// ---------------------------------------------------------------------------
// Overview page

function renderTag(render: string) {
  if (!render) return "";
  const kind = render.split(" ")[0]!;
  const prerendered = kind === "ssg" || kind === "prerendered";
  return `<span class="tag${prerendered ? "" : " neutral"}"><span class="dot"></span>${esc(render)}</span>`;
}

export function overviewPage(ctx: PageContext): string {
  const { rows, options } = ctx;
  const routeRows = rows
    .map(
      (r) =>
        `<tr><td class="m">${r.linkable ? `<a href="${esc(r.url)}">${esc(r.url)}</a>` : esc(r.url)}</td><td><span class="tag">${r.kind}</span></td><td>${renderTag(r.render)}</td><td class="f">${esc(r.file)}</td></tr>`,
    )
    .join("");
  const redirectRows = options.redirects
    .map(
      (r) =>
        `<tr><td class="m">${esc(r.from)}</td><td class="m muted">${esc(r.to)}</td><td><span class="tag">${r.status}</span></td></tr>`,
    )
    .join("");
  const config: Array<[string, string]> = [
    ["Deploy target", options.deploy],
    [
      "Locales",
      options.i18n
        ? options.i18n.locales
            .map((l) => (l === options.i18n!.defaultLocale ? `${l} (default)` : l))
            .join(", ")
        : "none",
    ],
    ["Site URL", options.siteUrl ?? "not set"],
    ["Routes dir", options.routesDir],
  ];
  const kv = (items: Array<[string, string]>) =>
    `<div class="kv">${items.map(([k, v]) => `<div>${esc(k)}</div><div class="v">${esc(v)}</div>`).join("")}</div>`;

  const main = `
<section class="rail page-head">
  <span class="label">Dev overview</span>
  <h1>Every route, at a glance.</h1>
  <p class="lede" style="margin-top:14px">What the file router sees, how each route renders, and the config <code>ashlar build</code> will use. Reload to refresh.</p>
</section>
<section class="rail">${stats(ctx)}</section>
<section class="rail" style="padding-block-start:40px">
  <span class="label">01 / Routes</span>
  <div class="shell" style="margin-top:14px"><div class="surface scroll"><table>
    <thead><tr><th>URL</th><th>Kind</th><th>Render</th><th>File</th></tr></thead>
    <tbody>${routeRows || `<tr><td colspan="4" class="muted">No routes yet. Add a file under <code>${esc(options.routesDir)}</code>.</td></tr>`}</tbody>
  </table></div></div>
</section>
${
  redirectRows
    ? `<section class="rail" style="padding-block-start:40px"><span class="label">02 / Redirects</span>
  <div class="shell" style="margin-top:14px"><div class="surface scroll"><table>
    <thead><tr><th>From</th><th>To</th><th>Status</th></tr></thead><tbody>${redirectRows}</tbody>
  </table></div></div></section>`
    : ""
}
<section class="rail" style="padding-block-start:40px">
  <span class="label">${redirectRows ? "03" : "02"} / Config and versions</span>
  <div class="two">
    <div class="shell"><div class="surface">${kv(config)}</div></div>
    <div class="shell"><div class="surface">${kv([["ashlarjs", ctx.ashlarVersion], ...ctx.versions])}</div></div>
  </div>
  <p class="muted" style="font-size:13px;margin:16px 0 0">Render modes are read from each route's source (<code>ssg()</code>, <code>ssr()</code>, <code>prerender</code>). <code>ashlar build</code> prints the authoritative list.</p>
</section>`;
  return layout(ctx, "AshlarJS dev overview", main);
}
