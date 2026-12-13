// The dev server's own pages: the welcome page at "/" and the /__ashlar overview.
//
// Dark first. A monochrome interface where the color lives in the artwork:
// an aurora hero panel, image-first cards with UI mocks floating on aurora
// art, joined panels and hairline bento grids. The artwork is pure CSS
// (assets/dev/aurora.css, adapted from AshlarUI's Aurora), inlined per page.

import { readFileSync } from "node:fs";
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
// Style

const THEME = readFileSync(new URL("../assets/dev/theme.css", import.meta.url), "utf8");
const AURORA = readFileSync(new URL("../assets/dev/aurora.css", import.meta.url), "utf8");

function style() {
  return `${THEME}
${AURORA}
:root{
--font-sans:"Onest Variable","Onest",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,"PingFang TC","Hiragino Sans",sans-serif;
--font-mono:"Maple Mono",ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace}
*{box-sizing:border-box}
html{background:var(--background);color:var(--foreground);font-family:var(--font-sans);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
body{margin:0}a{color:inherit;text-decoration:none}button{font:inherit;color:inherit}
::selection{background:var(--fill-strong)}
.mono{font-family:var(--font-mono)}
.wrap{max-width:1200px;margin:0 auto;padding-inline:20px}@media (min-width:768px){.wrap{padding-inline:32px}}

/* header: full width, transparent, scrolls away with the page */
.nav{position:relative;z-index:20;display:flex;align-items:center;gap:16px;height:60px;padding:0 12px 0 20px}
.nav-l{display:flex;align-items:center;flex:1;min-width:0}
.brand{display:flex;align-items:center;gap:8px;flex-shrink:0;margin:-4px;padding:4px;border-radius:8px;font-size:20px;font-weight:600;letter-spacing:-.04em;line-height:1}
.brand .ver{margin-inline-start:2px;padding:3px 6px;background:var(--fill-hover);border-radius:6px;font:11px var(--font-mono);letter-spacing:0;color:var(--muted-foreground)}
.nav-links{position:relative;display:flex;align-items:center;margin-inline-start:14px}
.nav-links .hl{position:absolute;top:0;left:0;height:36px;border-radius:8px;background:var(--fill-active);opacity:0;pointer-events:none}
.nav-links a{position:relative;z-index:1;display:flex;align-items:center;height:36px;padding:0 10px;border-radius:8px;font-size:16px;color:var(--muted-foreground)}
.nav-links a:hover{color:var(--foreground)}
.search{position:relative;display:flex;align-items:center;width:min(350px,30vw);height:38px;border-radius:999px;background:var(--fill-hover);color:var(--muted-foreground)}
.search:focus-within{box-shadow:inset 0 0 0 1px var(--fill-strong);color:var(--foreground)}
.search svg{position:absolute;left:13px;pointer-events:none}
.search input{width:100%;height:100%;padding:0 52px 0 40px;border:0;background:none;font:16px var(--font-sans);color:var(--foreground);outline:none}
.search input::placeholder{color:var(--muted-foreground)}
.search kbd{position:absolute;right:6px;display:flex;align-items:center;gap:3px;height:26px;padding:0 8px;border-radius:999px;background:var(--fill-active);font:12px var(--font-sans);color:var(--muted-foreground)}
.nav-r{display:flex;align-items:center;justify-content:flex-end;gap:4px;flex:1}
.ghost{display:flex;align-items:center;justify-content:center;height:36px;padding:0 10px;border:0;border-radius:8px;background:none;font-size:16px;color:var(--muted-foreground);cursor:pointer}
.ghost:hover{color:var(--foreground);background:var(--fill-hover)}
.ghost.icon{width:36px;padding:0}
:root:not([data-theme=light]) .icon svg:last-child,:root[data-theme=light] .icon svg:first-child{display:none}
.pill-btn{display:flex;align-items:center;height:32px;margin-inline-start:6px;padding:0 10px;border-radius:8px;background:var(--primary);color:var(--primary-foreground);font-size:16px;font-weight:500;white-space:nowrap}
.pill-btn:hover{background:color-mix(in srgb,var(--primary) 88%,var(--background))}
.nav :focus-visible{outline:2px solid var(--foreground);outline-offset:2px}
@media (prefers-reduced-motion:no-preference){
  .nav-links .hl{transition:transform .25s cubic-bezier(.2,.8,.2,1),width .25s cubic-bezier(.2,.8,.2,1),opacity .15s}
  .nav-links a,.ghost,.pill-btn{transition:background-color .15s,color .15s}
}
@media (max-width:1023px){.nav-links{display:none}}
@media (max-width:767px){.search,.brand .ver{display:none}.nav{padding:0 10px 0 16px}}

/* buttons */
.btn{display:inline-flex;align-items:center;gap:8px;height:48px;padding:0 22px;border-radius:14px;border:0;font-size:16px;font-weight:500;cursor:pointer;transition:transform .15s,background .15s,opacity .15s}
.btn:active{transform:translateY(1px)}.btn svg{transition:transform .2s}.btn:hover svg{transform:translateX(2px)}
.btn-white{background:var(--primary);color:var(--primary-foreground)}.btn-white:hover{opacity:.92}
.btn-glass{background:color-mix(in srgb,var(--foreground) 14%,transparent);color:var(--foreground);backdrop-filter:blur(10px)}.btn-glass:hover{background:color-mix(in srgb,var(--foreground) 22%,transparent)}
[data-copy] .done{display:none}[data-copy][data-done] .done{display:inline-flex;align-items:center;gap:8px}[data-copy][data-done] .idle{display:none}

/* hero */
.hero,.band{margin:0 12px;border-radius:32px}
.hero-in{display:grid;gap:48px;align-items:center;padding:56px 24px 28px;max-width:1320px;margin:0 auto;min-height:min(760px,calc(100vh - 76px))}
@media (min-width:1024px){.hero-in{grid-template-columns:1fr 1.02fr;padding:64px 56px}}
.status{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.status-live{display:inline-flex;align-items:center;gap:7px;height:24px;padding:0 9px;border-radius:7px;
  background:var(--success-subtle);color:var(--success-text);font-size:12px;font-weight:500;white-space:nowrap}
.status-live::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--success)}
@media (prefers-reduced-motion:no-preference){
  .status-live::before{animation:server-pulse 1.8s ease-out infinite}
}
@keyframes server-pulse{from{box-shadow:0 0 0 0 color-mix(in srgb,var(--success) 55%,transparent)}70%,to{box-shadow:0 0 0 5px transparent}}
.status-meta{display:inline-flex;align-items:center;gap:10px;color:color-mix(in srgb,var(--foreground) 75%,transparent);font:12px var(--font-mono);font-variant-numeric:tabular-nums}
.status-meta span+span{display:inline-flex;align-items:center;gap:10px}
.status-meta span+span::before{content:"";width:3px;height:3px;border-radius:50%;background:color-mix(in srgb,var(--foreground) 44%,transparent)}
.hero h1{margin:28px 0 0;font-size:calc(clamp(44px,5.8vw,84px) * .92);line-height:.98;font-weight:600;letter-spacing:-.045em;text-wrap:balance}
.hero h1 span{display:block;color:color-mix(in srgb,var(--foreground) 55%,transparent)}
.hero .lede{margin:24px 0 0;max-width:30rem;font-size:18px;line-height:1.6;color:color-mix(in srgb,var(--foreground) 78%,transparent);text-wrap:pretty}
.hero .lede code{font:.86em var(--font-mono);background:color-mix(in srgb,var(--foreground) 14%,transparent);padding:2px 7px;border-radius:7px;color:var(--foreground)}
.ctas{display:flex;flex-wrap:wrap;gap:10px;margin-top:34px}
@media (max-width:1023px){
  .hero-in{grid-template-columns:minmax(0,1fr)}
  .hero[data-aurora]::after{background:linear-gradient(color-mix(in srgb,var(--aurora-base) 50%,transparent),color-mix(in srgb,var(--aurora-base) 90%,transparent) 28%,transparent 78%)}
  .hero h1 span{color:color-mix(in srgb,var(--foreground) 80%,transparent)}
}
@media (max-width:420px){
  .hero-in{padding-inline:16px}
  .hero h1{font-size:calc(clamp(32px,9.5vw,40px) * .92)}
  .hero .win-foot{flex-wrap:wrap}
}

/* editor window (hero visual) */
.window{border-radius:24px;padding:10px;background:var(--fill-active);backdrop-filter:blur(18px);box-shadow:var(--shadow-xl),inset 0 0 0 1px var(--fill-strong)}
.win-in{border-radius:16px;overflow:hidden;background:var(--code);box-shadow:inset 0 0 0 1px var(--fill-hover)}
.win-bar{display:flex;align-items:center;gap:14px;height:42px;padding:0 14px;border-bottom:1px solid var(--fill-hover);font:12px var(--font-mono);color:color-mix(in srgb,var(--foreground) 50%,transparent)}
.lights{display:flex;gap:6px}.lights i{width:10px;height:10px;border-radius:50%;background:color-mix(in srgb,var(--foreground) 14%,transparent)}
.tab{display:inline-flex;align-items:center;gap:7px;height:26px;padding:0 10px;border-radius:8px;background:color-mix(in srgb,var(--foreground) 7%,transparent);color:color-mix(in srgb,var(--foreground) 85%,transparent)}
.win-body{display:grid}
@media (min-width:640px){.win-body{grid-template-columns:1.25fr 1fr}}
.code{margin:0;padding:18px 18px 22px;overflow:auto;font:12.5px/1.8 var(--font-mono);color:color-mix(in srgb,var(--foreground) 88%,transparent)}
.code .k{color:var(--tag-purple-text)}.code .s{color:var(--tag-green-text)}.code .t{color:var(--tag-orange-text)}.code .c{color:color-mix(in srgb,var(--foreground) 38%,transparent);font-style:italic}.code .f{color:var(--tag-blue-text)}
.preview{margin:10px;border-radius:12px;background:var(--background);color:var(--foreground);display:flex;flex-direction:column;overflow:hidden;min-height:240px}
.pv-bar{display:flex;align-items:center;gap:8px;height:30px;padding:0 10px;background:var(--shell);font:11px var(--font-mono);color:var(--muted-foreground)}
.pv-bar b{flex:1;height:18px;border-radius:6px;background:var(--background);display:flex;align-items:center;padding:0 8px;font-weight:400;color:var(--muted-foreground)}
.pv-body{flex:1;padding:22px 18px;display:flex;flex-direction:column;justify-content:center;gap:10px}
.pv-body h4{margin:0;font-size:26px;line-height:1.05;letter-spacing:-.04em;font-weight:600}
.pv-body p{margin:0;font-size:12.5px;color:var(--muted-foreground)}
.pv-body .b{align-self:flex-start;margin-top:6px;height:28px;padding:0 12px;border-radius:8px;background:var(--primary);color:var(--primary-foreground);font-size:12px;display:flex;align-items:center}
.win-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 8px 4px 10px}
.win-foot .t1{font-size:16px;font-weight:500}
.win-foot .t2{margin-top:2px;font-size:13px;color:color-mix(in srgb,var(--foreground) 60%,transparent)}
.chip-btn{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 14px;border-radius:12px;border:0;background:color-mix(in srgb,var(--foreground) 14%,transparent);color:var(--foreground);font-size:14px;cursor:pointer}
.chip-btn:hover{background:color-mix(in srgb,var(--foreground) 22%,transparent)}

/* sections */
.section{padding-block:120px 0}
.center{text-align:center;display:flex;flex-direction:column;align-items:center}
h2{margin:0;font-size:clamp(34px,4.6vw,64px);line-height:1.03;font-weight:600;letter-spacing:-.04em;text-wrap:balance}
.sub{margin:20px 0 0;max-width:34rem;font-size:19px;line-height:1.55;color:var(--muted-foreground);text-wrap:pretty}
.sub code,.empty code{font:.86em var(--font-mono);background:var(--fill-active);padding:2px 7px;border-radius:7px;color:var(--foreground)}
.row-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:28px}
.row-head h2{font-size:clamp(26px,3vw,36px);letter-spacing:-.035em}
.more{display:inline-flex;align-items:center;gap:4px;font-size:16px;color:var(--muted-foreground);white-space:nowrap}a.more:hover{color:var(--foreground)}

/* cards */
.cards{margin-top:56px;width:100%;display:grid;gap:28px 20px;text-align:start}
@media (min-width:640px){.cards{grid-template-columns:repeat(2,1fr)}}@media (min-width:1024px){.cards{grid-template-columns:repeat(3,1fr)}}
.card .media{aspect-ratio:4/3;border-radius:20px;display:flex;align-items:center;justify-content:center;padding:28px}
.card:hover .mock{transform:translateY(-3px)}
.caption{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:14px}
.caption b{font-size:17px;font-weight:500;letter-spacing:-.01em}
.caption span{font:14px var(--font-mono);color:var(--muted-foreground)}

/* UI mocks floating on art */
.mock{width:100%;max-width:300px;border-radius:14px;background:color-mix(in srgb,var(--background) 58%,transparent);backdrop-filter:blur(16px);box-shadow:var(--shadow-xl),inset 0 0 0 1px color-mix(in srgb,var(--foreground) 12%,transparent);color:var(--foreground);transition:transform .3s;overflow:hidden}
.m-bar{display:flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-bottom:1px solid color-mix(in srgb,var(--foreground) 8%,transparent)}
.m-bar i{width:7px;height:7px;border-radius:50%;background:color-mix(in srgb,var(--foreground) 22%,transparent)}
.m-bar em{margin-inline-start:8px;font:normal 10.5px var(--font-mono);color:color-mix(in srgb,var(--foreground) 60%,transparent)}
.m-body{padding:14px}
.ln{height:7px;border-radius:4px;background:var(--fill-strong);margin-top:8px}
.ln.h{height:12px;width:62%;background:color-mix(in srgb,var(--foreground) 75%,transparent);margin-top:0}
.m-url{display:flex;align-items:center;height:30px;padding:0 10px;border-radius:9px;background:color-mix(in srgb,var(--foreground) 8%,transparent);font:11.5px var(--font-mono);color:color-mix(in srgb,var(--foreground) 55%,transparent);margin-top:8px}
.m-url:first-child{margin-top:0}.m-url b{font-weight:500;color:var(--foreground);background:var(--fill-strong);padding:2px 6px;border-radius:6px;margin-inline-start:2px}
.m-layout{display:grid;grid-template-columns:70px 1fr;gap:8px;padding:10px}
.m-side{border-radius:8px;background:var(--fill-hover);padding:8px}
.m-side .ln{height:5px;margin-top:7px}.m-side .ln:first-child{margin-top:0;background:color-mix(in srgb,var(--foreground) 40%,transparent)}
.m-page{border-radius:8px;padding:10px;box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--foreground) 55%,transparent);background:var(--fill-hover)}
.m-doc{display:grid;grid-template-columns:1fr 54px;gap:10px;padding:14px}
.m-h{font:600 15px var(--font-sans);letter-spacing:-.02em}
.m-code{margin-top:10px;border-radius:7px;background:color-mix(in srgb,var(--background) 45%,transparent);padding:8px;font:10px/1.6 var(--font-mono);color:color-mix(in srgb,var(--foreground) 70%,transparent)}
.m-code .k{color:var(--tag-purple-text)}
.m-toc .ln{height:5px;margin-top:6px}
.m-term{padding:12px 14px;font:11px/1.75 var(--font-mono);color:color-mix(in srgb,var(--foreground) 70%,transparent)}
.m-term .p{color:color-mix(in srgb,var(--foreground) 40%,transparent)}.m-term .ok{color:var(--tag-blue-text)}
.m-404{padding:22px 14px;text-align:center}
.m-404 b{display:block;font-size:64px;line-height:1;font-weight:700;letter-spacing:-.05em;color:transparent;-webkit-text-stroke:1.5px color-mix(in srgb,var(--foreground) 85%,transparent)}
.m-404 span{display:inline-block;margin-top:10px;font:11px var(--font-mono);padding:3px 9px;border-radius:999px;background:color-mix(in srgb,var(--foreground) 12%,transparent);color:color-mix(in srgb,var(--foreground) 80%,transparent)}

/* joined panel */
.joined{display:grid;border-radius:24px;background:var(--shell);overflow:hidden}
@media (min-width:900px){.joined{grid-template-columns:repeat(3,1fr)}}
.col{padding:22px 22px 24px;border-top:1px solid var(--border)}
.col:first-child{border-top:0}
@media (min-width:900px){.col{border-top:0;border-inline-start:1px solid var(--border)}.col:first-child{border-inline-start:0}}
.col-head{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:500;margin-bottom:16px}
.col-head span{font:13px var(--font-mono);color:var(--muted-foreground);font-weight:400}
.items{display:grid;gap:8px}
.item{display:flex;align-items:center;justify-content:space-between;gap:10px;height:42px;padding:0 14px;border-radius:12px;background:var(--background);font:13px var(--font-mono)}
.item .tag{font:12px var(--font-sans);color:var(--muted-foreground)}
.item .tag.ok::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--success);margin-inline-end:6px;vertical-align:1px}
.empty{font-size:14px;color:var(--muted-foreground);padding:10px 2px}

/* bento */
.bento{display:grid;border-radius:24px;overflow:hidden;box-shadow:inset 0 0 0 1px var(--border);background:var(--border);gap:1px}
@media (min-width:640px){.bento{grid-template-columns:repeat(2,1fr)}}@media (min-width:1024px){.bento{grid-template-columns:repeat(4,1fr)}}
.cell{background:var(--background);padding:20px 20px 24px}
.vis{height:132px;border-radius:14px;background:var(--shell);display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;padding:12px;font:15px var(--font-mono);color:var(--foreground)}
.vis .chip{padding:5px 10px;border-radius:8px;background:var(--fill-active);font-size:12.5px;color:var(--muted-foreground)}
.vis .chip.on{background:var(--primary);color:var(--primary-foreground)}
.vis .big{font-size:22px;letter-spacing:-.02em}
.vis .dim{color:var(--muted-foreground)}
.bars{width:72%;display:grid;gap:7px}.bars i{display:block;height:8px;border-radius:4px;background:var(--fill-active);overflow:hidden;position:relative}
.bars i::after{content:"";position:absolute;inset:0;width:var(--w);border-radius:4px;background:var(--foreground);opacity:.85;animation:fill 2.6s ease-in-out infinite alternate}
@keyframes fill{from{width:8%}to{width:var(--w)}}
@media (prefers-reduced-motion:reduce){.bars i::after{animation:none}}
.cell h3{margin:18px 0 0;font-size:16px;font-weight:500;letter-spacing:-.01em}
.cell p{margin:6px 0 0;font-size:14px;line-height:1.5;color:var(--muted-foreground)}

/* overview */
.band-in{max-width:1200px;margin:0 auto;padding:72px 24px 64px}@media (min-width:768px){.band-in{padding:88px 32px 72px}}
.band h1{margin:22px 0 0;font-size:clamp(40px,5vw,68px);line-height:1;font-weight:600;letter-spacing:-.045em}
.band .lede{margin:18px 0 0;max-width:34rem;font-size:18px;line-height:1.6;color:color-mix(in srgb,var(--foreground) 72%,transparent)}
.band .lede code{font:.86em var(--font-mono);background:color-mix(in srgb,var(--foreground) 12%,transparent);padding:2px 7px;border-radius:7px;color:var(--foreground)}
.stats{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;margin-top:40px;border-radius:18px;overflow:hidden;background:color-mix(in srgb,var(--foreground) 12%,transparent);max-width:720px}
@media (min-width:640px){.stats{grid-template-columns:repeat(4,1fr)}}
.stat{padding:16px 18px;background:color-mix(in srgb,var(--background) 50%,transparent);backdrop-filter:blur(10px)}
.stat b{display:block;font-size:26px;font-weight:600;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.stat span{display:block;margin-top:2px;font-size:13px;color:color-mix(in srgb,var(--foreground) 62%,transparent)}
.panel{border-radius:24px;background:var(--shell);overflow:hidden}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:14.5px}
th{text-align:start;font-weight:500;font-size:13px;color:var(--muted-foreground);padding:16px 20px 12px;white-space:nowrap}
td{padding:13px 20px;border-top:1px solid var(--border);vertical-align:middle}
td.m{font:13.5px var(--font-mono)}td.f{font:13px var(--font-mono);color:var(--muted-foreground)}
td a{text-decoration:underline;text-decoration-color:var(--border);text-underline-offset:4px}td a:hover{text-decoration-color:currentColor}
.tag2{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:999px;background:var(--fill-active);font-size:12.5px;color:var(--muted-foreground);white-space:nowrap}
.tag2.ok::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--success)}
.two{display:grid;gap:20px}@media (min-width:900px){.two{grid-template-columns:1fr 1fr}}
.kv{display:grid;grid-template-columns:minmax(130px,max-content) 1fr}
.kv div{padding:14px 20px;border-top:1px solid var(--border);font-size:14.5px}
.kv div:nth-child(-n+2){border-top:0}.kv div:nth-child(odd){color:var(--muted-foreground)}.kv .v{font:13.5px var(--font-mono)}
.note{margin:18px 0 0;font-size:14px;color:var(--muted-foreground)}
.note code{font:.9em var(--font-mono);color:var(--muted-foreground)}

footer{margin-top:120px;border-top:1px solid var(--border)}
.foot{display:flex;flex-wrap:wrap;gap:10px 28px;justify-content:space-between;padding-block:28px 40px;font-size:14px;color:var(--muted-foreground)}
`;
}

// ---------------------------------------------------------------------------
// Icons (lucide geometry)

const icon = (d: string, size = 16) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ARROW_UP_RIGHT = '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>';
const CHEVRON = '<path d="m9 18 6-6-6-6"/>';
const COPY =
  '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
const SEARCH = '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>';
const CHECK = '<path d="M20 6 9 17l-5-5"/>';
const MOON = '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>';
const SUN =
  '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>';
const FILE =
  '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>';

/** Button content that swaps to "Copied" after a click. */
const copyLabel = (label: string, size = 16) =>
  `<span class="idle" style="display:inline-flex;align-items:center;gap:8px">${icon(COPY, size)}${esc(label)}</span><span class="done">${icon(CHECK, size)}Copied</span>`;

// ---------------------------------------------------------------------------
// Shell

const FAVICON = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>.t{fill:#0b0b0c}.m{fill:#f4f4f5}@media (prefers-color-scheme:dark){.t{fill:#f4f4f5}.m{fill:#0b0b0c}}</style><rect class="t" width="64" height="64" rx="16"/><path class="m" d="M31 15.5 15.8 49h10.9l4.3-9.6z"/><path class="m" d="M33 15.5 48.2 49H37.3L33 39.4z" opacity=".5"/></svg>',
)}`;

const HEAD_SCRIPT = `(()=>{try{if(localStorage.getItem("ashlar-dev-theme")==="light")document.documentElement.dataset.theme="light"}catch{}})()`;

const BODY_SCRIPT = `
const links=document.querySelector(".nav-links");
if(links){
  const hl=links.querySelector(".hl");
  links.addEventListener("pointerover",(e)=>{
    const a=e.target.closest("a");if(!a)return;
    hl.style.width=a.offsetWidth+"px";hl.style.transform="translateX("+a.offsetLeft+"px)";hl.style.opacity="1";
  });
  links.addEventListener("pointerleave",()=>{hl.style.opacity="0"});
}
const jump=document.querySelector(".search input");
if(jump){
  document.addEventListener("keydown",(e)=>{
    if((e.key==="k"&&(e.metaKey||e.ctrlKey))||(e.key==="/"&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName))){e.preventDefault();jump.focus();jump.select()}
    if(e.key==="Escape"&&document.activeElement===jump)jump.blur();
  });
  jump.addEventListener("keydown",(e)=>{
    if(e.key!=="Enter")return;
    let to=jump.value.trim();if(!to)return;
    if(!to.startsWith("/"))to="/"+to;
    location.href=to;
  });
}
document.addEventListener("click",(e)=>{
  const copy=e.target.closest("[data-copy]");
  if(copy){navigator.clipboard?.writeText(copy.dataset.copy).then(()=>{copy.dataset.done="";setTimeout(()=>delete copy.dataset.done,1600)});return}
  if(e.target.closest("[data-theme-toggle]")){
    const root=document.documentElement;
    if(root.dataset.theme==="light")delete root.dataset.theme;else root.dataset.theme="light";
    try{localStorage.setItem("ashlar-dev-theme",root.dataset.theme||"dark")}catch{}
  }
});`;

function layout(ctx: PageContext, title: string, main: string, overview = false) {
  const links = overview
    ? [
        ["routes", "Routes"],
        ...(ctx.options.redirects.length ? [["redirects", "Redirects"]] : []),
        ["config", "Config"],
      ]
    : [
        ["routes", "File routes"],
        ["project", "Project"],
        ["features", "Built in"],
      ];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><link rel="icon" href="${FAVICON}"><script>${HEAD_SCRIPT}</script><style>${style()}</style></head><body>
<header class="nav">
<div class="nav-l">
<a class="brand" href="/">${ctx.mark(24)}<span>AshlarJS</span><span class="ver">v${esc(ctx.ashlarVersion)}</span></a>
<nav class="nav-links" aria-label="Page sections"><span class="hl" aria-hidden="true"></span>
${links.map(([id, label]) => `<a href="#${id}">${label}</a>`).join("")}
</nav>
</div>
<label class="search">${icon(SEARCH, 18)}<input type="text" list="ashlar-routes" placeholder="Jump to a route" aria-label="Jump to a route" autocomplete="off" spellcheck="false"><kbd>⌘ K</kbd>
<datalist id="ashlar-routes">${ctx.rows
    .filter((r) => r.linkable)
    .map((r) => `<option value="${esc(r.url)}"></option>`)
    .join("")}</datalist></label>
<div class="nav-r">
<button class="ghost icon" type="button" data-theme-toggle aria-label="Toggle color theme">${icon(SUN, 18)}${icon(MOON, 18)}</button>
<a class="pill-btn" href="${overview ? "/" : ctx.overviewPath}">${overview ? "Open app" : "Dev overview"}</a>
</div></header>
<main>${main}</main>
<footer><div class="wrap foot"><span>Served by the AshlarJS dev server. Nothing on this page ships in a build.</span><span class="mono">ashlarjs ${esc(ctx.ashlarVersion)}</span></div></footer>
<script>${BODY_SCRIPT}</script></body></html>`;
}

function serverStatus(ctx: PageContext) {
  const solid = ctx.versions.find(([name]) => name === "solid-js")?.[1];
  return `<div class="status">
    <span class="status-live">Dev server running</span>
    <span class="status-meta">${solid ? `<span>Solid ${esc(solid)}</span>` : ""}<span>${esc(ctx.options.deploy)}</span></span>
  </div>`;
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

<span class="c">// prerendered at build time</span>
<span class="k">export const</span> route = <span class="f">defineFileRoute</span>(<span class="s">"/"</span>, { info: <span class="f">ssg</span>() });

<span class="k">export default function</span> <span class="f">Home</span>() {
  <span class="k">return</span> (
    <span class="t">&lt;main&gt;</span>
      <span class="t">&lt;Title&gt;</span>Home<span class="t">&lt;/Title&gt;</span>
      <span class="t">&lt;h1&gt;</span>Hello from AshlarJS<span class="t">&lt;/h1&gt;</span>
    <span class="t">&lt;/main&gt;</span>
  );
}`;

const browserMock = (url: string) =>
  `<div class="mock"><div class="m-bar"><i></i><i></i><i></i><em>${esc(url)}</em></div><div class="m-body"><div class="ln h"></div><div class="ln" style="width:92%"></div><div class="ln" style="width:84%"></div><div class="ln" style="width:58%"></div></div></div>`;

const CONVENTION_CARDS: Array<{ file: string; url: string; mock: string }> = [
  { file: "about.tsx", url: "/about", mock: browserMock("localhost/about") },
  {
    file: "blog/[slug].tsx",
    url: "/blog/:slug",
    mock: `<div class="mock"><div class="m-body"><div class="m-url">/blog/<b>hello-world</b></div><div class="m-url">/blog/<b>solid-2</b></div><div class="m-url">/blog/<b>shipping-ssg</b></div></div></div>`,
  },
  {
    file: "docs.tsx + docs/",
    url: "layout",
    mock: `<div class="mock"><div class="m-bar"><i></i><i></i><i></i><em>/docs/button</em></div><div class="m-layout"><div class="m-side"><div class="ln"></div><div class="ln"></div><div class="ln" style="width:70%"></div><div class="ln"></div><div class="ln" style="width:80%"></div></div><div class="m-page"><div class="ln h" style="width:70%"></div><div class="ln"></div><div class="ln" style="width:75%"></div></div></div></div>`,
  },
  {
    file: "guide.mdx",
    url: "/guide",
    mock: `<div class="mock"><div class="m-doc"><div><div class="m-h"># Guide</div><div class="ln" style="width:94%"></div><div class="ln" style="width:80%"></div><div class="m-code"><span class="k">pnpm</span> add ashlarjs</div></div><div class="m-toc"><div class="ln" style="background:color-mix(in srgb,var(--foreground) 50%,transparent)"></div><div class="ln"></div><div class="ln"></div><div class="ln" style="width:70%"></div></div></div></div>`,
  },
  {
    file: "llms.txt.ts",
    url: "/llms.txt",
    mock: `<div class="mock"><div class="m-bar"><i></i><i></i><i></i><em>terminal</em></div><div class="m-term"><div><span class="p">$</span> curl -i /llms.txt</div><div class="ok">HTTP/1.1 200 OK</div><div>content-type: text/plain</div><div class="p"># AshlarJS docs index</div></div></div>`,
  },
  {
    file: "[...404].tsx",
    url: "not found",
    mock: `<div class="mock"><div class="m-404"><b>404</b><span>/does-not-exist</span></div></div>`,
  },
];

function projectPanel(ctx: PageContext) {
  const { rows, options } = ctx;
  const pages = rows.filter((r) => r.kind === "page" || r.kind === "not-found");
  const endpoints = rows.filter((r) => r.kind === "endpoint");
  const list = (items: RouteRow[]) => {
    if (items.length === 0) return `<div class="empty">None yet.</div>`;
    const shown = items.slice(0, 5);
    const rest = items.length - shown.length;
    return `<div class="items">${shown
      .map((r) => {
        const mode = r.kind === "not-found" ? "404" : r.render.replace(" (default)", "");
        const ok = mode === "ssg" || mode === "prerendered";
        return `<div class="item"><span>${esc(r.url)}</span><span class="tag${ok ? " ok" : ""}">${esc(mode)}</span></div>`;
      })
      .join("")}${rest > 0 ? `<div class="empty">+${rest} more in the overview</div>` : ""}</div>`;
  };
  const i18n = options.i18n;
  const locales = i18n
    ? i18n.locales.map(
        (l) =>
          `<div class="item"><span>${l === i18n.defaultLocale ? "/" : `/${esc(l)}`}</span><span class="tag">${esc(l)}${l === i18n.defaultLocale ? " · default" : ""}</span></div>`,
      )
    : [
        `<div class="empty">One locale. Add <code>i18n</code> to <code>ashlar()</code> for more.</div>`,
      ];
  const redirectLine = `<div class="item"><span>redirects</span><span class="tag">${options.redirects.length}</span></div>`;
  return `<div class="joined">
<div class="col"><div class="col-head">Page routes <span>${pages.length}</span></div>${list(pages)}</div>
<div class="col"><div class="col-head">Endpoints <span>${endpoints.length}</span></div>${list(endpoints)}</div>
<div class="col"><div class="col-head">Locales <span>${i18n?.locales.length ?? 1}</span></div><div class="items">${locales.join("")}${redirectLine}</div></div>
</div>`;
}

function builtIn(ctx: PageContext) {
  const deploy = ctx.options.deploy;
  const targets = (["node", "static", "cloudflare"] as const)
    .map((t) => `<span class="chip${t === deploy ? " on" : ""}">${t}</span>`)
    .join("");
  const cells: Array<[visual: string, title: string, text: string]> = [
    [
      `<div class="bars"><i style="--w:92%"></i><i style="--w:64%"></i><i style="--w:78%"></i><i style="--w:40%"></i></div>`,
      "Streaming SSR",
      "HTML streams as data resolves, then hydrates in place.",
    ],
    [
      `<span class="big">ssg()</span>`,
      "Prerendering",
      "One call on a route, static HTML out of ashlar build.",
    ],
    [
      `<span class="big"><span class="dim">{</span> .mdx <span class="dim">}</span></span>`,
      "MDX pages",
      "Frontmatter, Shiki highlighting and a table of contents.",
    ],
    [
      `<span class="chip on">/</span><span class="chip">/ja</span><span class="chip">/zh-hant</span>`,
      "Locale routing",
      "Prefixed URLs, hreflang links, one build per locale.",
    ],
    [
      `<span class="dim">/old</span>&nbsp;→&nbsp;/new&nbsp;<span class="chip">301</span>`,
      "Redirects",
      "From config or a route, as _redirects or middleware.",
    ],
    [targets, "Deploy targets", "Node, a static host, or a Cloudflare Worker."],
    [
      `<span>paths.<span class="dim">docs</span>(<span class="dim">slug</span>)</span>`,
      "Typed links",
      "Route paths checked by TypeScript from the file tree.",
    ],
    [
      `<span class="chip on">GET</span>&nbsp;/llms.txt`,
      "Endpoints",
      "Export GET from a .ts route and return a Response.",
    ],
  ];
  return `<div class="bento">${cells
    .map(
      ([v, t, p]) =>
        `<div class="cell"><div class="vis">${v}</div><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`,
    )
    .join("")}</div>`;
}

export function welcomePage(ctx: PageContext): string {
  const dir = ctx.options.routesDir.replace(/^\.\//, "").replace(/\/$/, "");
  const file = `${dir}/index.tsx`;
  const main = `
<section class="hero" data-aurora="hero"><div class="hero-in">
  <div>
    ${serverStatus(ctx)}
    <h1>Your app is live.<span>Give it a front page.</span></h1>
    <p class="lede">Nothing renders <code>/</code> yet, so the dev server shows this page in its place. Save a route as <code>${esc(file)}</code> and your page takes over: streamed, hydrated and hot-reloaded.</p>
    <div class="ctas">
      <button class="btn btn-white" type="button" data-copy="${esc(SNIPPET_TEXT)}">${copyLabel("Copy starter page")}</button>
      <a class="btn btn-glass" href="${ctx.overviewPath}">Dev overview ${icon(ARROW_UP_RIGHT)}</a>
    </div>
  </div>
  <div class="window">
    <div class="win-in">
      <div class="win-bar"><span class="lights"><i></i><i></i><i></i></span><span class="tab">${icon(FILE, 12)}index.tsx</span></div>
      <div class="win-body">
        <pre class="code">${SNIPPET_HTML}</pre>
        <div class="preview"><div class="pv-bar"><b>localhost/</b></div><div class="pv-body"><h4>Hello from AshlarJS</h4><p>Rendered on the server, hydrated in the browser.</p><span class="b">Get started</span></div></div>
      </div>
    </div>
    <div class="win-foot">
      <div><div class="t1">Your first page</div><div class="t2 mono">${esc(file)} · ssg</div></div>
      <button class="chip-btn" type="button" data-copy="${esc(SNIPPET_TEXT)}">${copyLabel("Copy", 15)}</button>
    </div>
  </div>
</div></section>

<section id="routes" class="section"><div class="wrap center">
  <h2>Every route is a file.</h2>
  <p class="sub">Drop a file in <code>${esc(dir)}</code> and it is a URL. Brackets make parameters, folders make layouts, and a <code>.ts</code> file answers requests.</p>
  <div class="cards">${CONVENTION_CARDS.map(
    (c, i) =>
      `<article class="card"><div class="media" data-aurora="card-${i + 1}">${c.mock}</div><div class="caption"><b>${esc(c.file)}</b><span>${esc(c.url)}</span></div></article>`,
  ).join("")}</div>
</div></section>

<section id="project" class="section"><div class="wrap">
  <div class="row-head"><h2>This project</h2><a class="more" href="${ctx.overviewPath}">Open overview ${icon(CHEVRON, 16)}</a></div>
  ${projectPanel(ctx)}
</div></section>

<section id="features" class="section"><div class="wrap">
  <div class="row-head"><h2>Built in</h2></div>
  ${builtIn(ctx)}
</div></section>`;
  return layout(ctx, "Welcome to AshlarJS", main);
}

// ---------------------------------------------------------------------------
// Overview page

function renderTag(render: string) {
  if (!render) return "";
  const kind = render.split(" ")[0]!;
  const ok = kind === "ssg" || kind === "prerendered";
  return `<span class="tag2${ok ? " ok" : ""}">${esc(render)}</span>`;
}

export function overviewPage(ctx: PageContext): string {
  const { rows, options } = ctx;
  const count = (kind: RouteKind) => rows.filter((r) => r.kind === kind).length;
  const stats: Array<[string, string]> = [
    [String(count("page")), "page routes"],
    [String(count("endpoint")), "endpoints"],
    [String(options.redirects.length), "redirects"],
    [options.deploy, "deploy target"],
  ];
  const routeRows = rows
    .map(
      (r) =>
        `<tr><td class="m">${r.linkable ? `<a href="${esc(r.url)}">${esc(r.url)}</a>` : esc(r.url)}</td><td><span class="tag2">${r.kind}</span></td><td>${renderTag(r.render)}</td><td class="f">${esc(r.file)}</td></tr>`,
    )
    .join("");
  const redirectRows = options.redirects
    .map(
      (r) =>
        `<tr><td class="m">${esc(r.from)}</td><td class="m" style="color:var(--muted-foreground)">${esc(r.to)}</td><td><span class="tag2">${r.status}</span></td></tr>`,
    )
    .join("");
  const i18n = options.i18n;
  const config: Array<[string, string]> = [
    ["Deploy target", options.deploy],
    [
      "Locales",
      i18n
        ? i18n.locales.map((l) => (l === i18n.defaultLocale ? `${l} (default)` : l)).join(", ")
        : "none",
    ],
    ["Site URL", options.siteUrl ?? "not set"],
    ["Routes dir", options.routesDir],
  ];
  const kv = (items: Array<[string, string]>) =>
    `<div class="kv">${items.map(([k, v]) => `<div>${esc(k)}</div><div class="v">${esc(v)}</div>`).join("")}</div>`;

  const main = `
<section class="band" data-aurora="panel"><div class="band-in">
  ${serverStatus(ctx)}
  <h1>Dev overview</h1>
  <p class="lede">What the file router sees, how each route renders, and the config <code>ashlar build</code> will use. Reload to refresh.</p>
  <div class="stats">${stats.map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div>
</div></section>

<section id="routes" class="section" style="padding-top:88px"><div class="wrap">
  <div class="row-head"><h2>Routes</h2><span class="more">${rows.length} files</span></div>
  <div class="panel scroll"><table>
    <thead><tr><th>URL</th><th>Kind</th><th>Render</th><th>File</th></tr></thead>
    <tbody>${routeRows || `<tr><td colspan="4" style="color:var(--muted-foreground)">No routes yet. Add a file under <code>${esc(options.routesDir)}</code>.</td></tr>`}</tbody>
  </table></div>
  <p class="note">Render modes are read from each route's source (<code>ssg()</code>, <code>ssr()</code>, <code>prerender</code>). <code>ashlar build</code> prints the authoritative list.</p>
</div></section>
${
  redirectRows
    ? `<section id="redirects" class="section" style="padding-top:88px"><div class="wrap">
  <div class="row-head"><h2>Redirects</h2><span class="more">${options.redirects.length} rules</span></div>
  <div class="panel scroll"><table><thead><tr><th>From</th><th>To</th><th>Status</th></tr></thead><tbody>${redirectRows}</tbody></table></div>
</div></section>`
    : ""
}
<section id="config" class="section" style="padding-top:88px"><div class="wrap">
  <div class="row-head"><h2>Config and versions</h2></div>
  <div class="two"><div class="panel">${kv(config)}</div><div class="panel">${kv([["ashlarjs", ctx.ashlarVersion], ...ctx.versions])}</div></div>
</div></section>`;
  return layout(ctx, "AshlarJS dev overview", main, true);
}
