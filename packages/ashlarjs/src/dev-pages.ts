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

const DARK = `--bg:#0b0b0c;--fg:#f4f4f5;--muted:#9d9da6;--faint:#6b6b74;--soft:#151517;--soft-2:#1e1e21;
--line:rgba(255,255,255,.07);--primary:#f4f4f5;--primary-fg:#0b0b0c;--ok:#4ade80`;
const LIGHT = `--bg:#ffffff;--fg:#0a0a0b;--muted:#6e6e73;--faint:#9a9aa0;--soft:#f3f3f4;--soft-2:#e9e9eb;
--line:rgba(0,0,0,.08);--primary:#0a0a0b;--primary-fg:#ffffff;--ok:#16a34a`;

const AURORA = readFileSync(new URL("../assets/dev/aurora.css", import.meta.url), "utf8");

function style() {
  return `${AURORA}
:root{color-scheme:dark;${DARK};
--font-sans:"Onest Variable","Onest",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,"PingFang TC","Hiragino Sans",sans-serif;
--font-mono:"Maple Mono",ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace}
:root[data-theme=light]{color-scheme:light;${LIGHT}}
*{box-sizing:border-box}
html{background:var(--bg);color:var(--fg);font-family:var(--font-sans);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
body{margin:0}a{color:inherit;text-decoration:none}button{font:inherit;color:inherit}
::selection{background:rgba(139,123,255,.35)}
.mono{font-family:var(--font-mono)}
.wrap{max-width:1200px;margin:0 auto;padding-inline:20px}@media (min-width:768px){.wrap{padding-inline:32px}}

/* nav */
.nav{position:sticky;top:0;z-index:20;padding:22px 24px 10px;margin-bottom:-80px;pointer-events:none}
.nav-in{position:relative;display:flex;align-items:center;justify-content:space-between;height:56px;padding:0 10px 0 18px;
  border-radius:999px;background:var(--bg);pointer-events:auto}
/* Feather the scroll edge behind the glass, leaving the controls sharp. */
@supports (backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px)){
  @media (prefers-reduced-transparency:no-preference){
    .nav::before{content:"";position:absolute;inset:0 0 -24px;background:color-mix(in srgb,var(--bg) 38%,transparent);
      -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);
      mask-image:linear-gradient(#000 0%,#0009 55%,transparent)}
    .nav-in{background:linear-gradient(165deg,#ffffff14,transparent 45%,#ffffff09),color-mix(in srgb,var(--bg) 52%,transparent);
      -webkit-backdrop-filter:blur(24px) saturate(175%);backdrop-filter:blur(24px) saturate(175%);
      box-shadow:inset 0 1px 0 #ffffff45,inset 0 0 0 1px #ffffff1c,inset 0 -1px 0 #0002,0 6px 24px #0002}
  }
}
.nav .ver,.nav .ghost{color:color-mix(in srgb,var(--fg) 88%,transparent)}
.hero,.band{padding-top:72px}
@media (max-width:480px){.nav{padding-inline:18px}.nav-in{padding-inline:12px 8px}.nav .pill-btn{padding-inline:12px;margin:0;font-size:14px}.brand{gap:6px}}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px;letter-spacing:-.02em}
.brand .ver{font:500 12px var(--font-mono);color:var(--faint);letter-spacing:0}
.nav-r{display:flex;align-items:center;gap:4px}
.ghost{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:999px;border:0;background:none;color:var(--muted);font-size:15px;cursor:pointer;transition:color .15s,background .15s}
.ghost:hover{color:var(--fg);background:var(--soft)}
.ghost.icon{width:36px;padding:0;justify-content:center}
.pill-btn{display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:999px;background:var(--primary);color:var(--primary-fg);font-size:15px;font-weight:500;margin-inline-start:6px}
@media (max-width:639px){.hide-sm{display:none}}

/* buttons */
.btn{display:inline-flex;align-items:center;gap:8px;height:48px;padding:0 22px;border-radius:14px;border:0;font-size:16px;font-weight:500;cursor:pointer;transition:transform .15s,background .15s,opacity .15s}
.btn:active{transform:translateY(1px)}.btn svg{transition:transform .2s}.btn:hover svg{transform:translateX(2px)}
.btn-white{background:#fff;color:#0b0b0c}.btn-white:hover{opacity:.92}
.btn-glass{background:rgba(255,255,255,.14);color:#fff;backdrop-filter:blur(10px)}.btn-glass:hover{background:rgba(255,255,255,.22)}
[data-copy] .done{display:none}[data-copy][data-done] .done{display:inline-flex;align-items:center;gap:8px}[data-copy][data-done] .idle{display:none}

/* hero */
.hero{margin:4px 12px 0;border-radius:32px;color:#fff}
.hero-in{display:grid;gap:48px;align-items:center;padding:56px 24px 28px;max-width:1320px;margin:0 auto;min-height:min(760px,calc(100vh - 76px))}
@media (min-width:1024px){.hero-in{grid-template-columns:1fr 1.02fr;padding:64px 56px}}
.status{display:inline-flex;align-items:center;gap:10px;height:34px;padding:0 14px 0 12px;border-radius:999px;background:rgba(255,255,255,.12);backdrop-filter:blur(10px);font-size:13.5px;color:rgba(255,255,255,.86)}
.status .sep{width:1px;height:12px;background:rgba(255,255,255,.22)}
.dot{width:7px;height:7px;border-radius:50%;background:var(--ok);box-shadow:0 0 0 3px rgba(74,222,128,.22)}
.hero h1{margin:28px 0 0;font-size:clamp(44px,5.8vw,84px);line-height:.98;font-weight:600;letter-spacing:-.045em;text-wrap:balance}
.hero h1 span{display:block;color:rgba(255,255,255,.55)}
.hero .lede{margin:24px 0 0;max-width:30rem;font-size:18px;line-height:1.6;color:rgba(255,255,255,.78);text-wrap:pretty}
.hero .lede code{font:.86em var(--font-mono);background:rgba(255,255,255,.14);padding:2px 7px;border-radius:7px;color:#fff}
.ctas{display:flex;flex-wrap:wrap;gap:10px;margin-top:34px}

/* editor window (hero visual) */
.window{border-radius:24px;padding:10px;background:rgba(255,255,255,.1);backdrop-filter:blur(18px);box-shadow:0 40px 100px -30px rgba(8,6,40,.75),inset 0 0 0 1px rgba(255,255,255,.16)}
.win-in{border-radius:16px;overflow:hidden;background:#0d0d12;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
.win-bar{display:flex;align-items:center;gap:14px;height:42px;padding:0 14px;border-bottom:1px solid rgba(255,255,255,.06);font:12px var(--font-mono);color:rgba(255,255,255,.5)}
.lights{display:flex;gap:6px}.lights i{width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.14)}
.tab{display:inline-flex;align-items:center;gap:7px;height:26px;padding:0 10px;border-radius:8px;background:rgba(255,255,255,.07);color:rgba(255,255,255,.85)}
.win-body{display:grid}
@media (min-width:640px){.win-body{grid-template-columns:1.25fr 1fr}}
.code{margin:0;padding:18px 18px 22px;overflow:auto;font:12.5px/1.8 var(--font-mono);color:rgba(255,255,255,.88)}
.code .k{color:#b4a7ff}.code .s{color:#8ee6c4}.code .t{color:#ffb38a}.code .c{color:rgba(255,255,255,.38);font-style:italic}.code .f{color:#7cc4ff}
.preview{margin:10px;border-radius:12px;background:#fff;color:#0b0b0c;display:flex;flex-direction:column;overflow:hidden;min-height:240px}
.pv-bar{display:flex;align-items:center;gap:8px;height:30px;padding:0 10px;background:#f2f2f4;font:11px var(--font-mono);color:#7a7a82}
.pv-bar b{flex:1;height:18px;border-radius:6px;background:#fff;display:flex;align-items:center;padding:0 8px;font-weight:400;color:#55555c}
.pv-body{flex:1;padding:22px 18px;display:flex;flex-direction:column;justify-content:center;gap:10px}
.pv-body h4{margin:0;font-size:26px;line-height:1.05;letter-spacing:-.04em;font-weight:600}
.pv-body p{margin:0;font-size:12.5px;color:#6e6e73}
.pv-body .b{align-self:flex-start;margin-top:6px;height:28px;padding:0 12px;border-radius:8px;background:#0b0b0c;color:#fff;font-size:12px;display:flex;align-items:center}
.win-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 8px 4px 10px}
.win-foot .t1{font-size:16px;font-weight:500}
.win-foot .t2{margin-top:2px;font-size:13px;color:rgba(255,255,255,.6)}
.chip-btn{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 14px;border-radius:12px;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:14px;cursor:pointer}
.chip-btn:hover{background:rgba(255,255,255,.22)}

/* sections */
.section{padding-block:120px 0}
.center{text-align:center;display:flex;flex-direction:column;align-items:center}
h2{margin:0;font-size:clamp(34px,4.6vw,64px);line-height:1.03;font-weight:600;letter-spacing:-.04em;text-wrap:balance}
.sub{margin:20px 0 0;max-width:34rem;font-size:19px;line-height:1.55;color:var(--muted);text-wrap:pretty}
.sub code,.empty code{font:.86em var(--font-mono);background:var(--soft-2);padding:2px 7px;border-radius:7px;color:var(--fg)}
.row-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:28px}
.row-head h2{font-size:clamp(26px,3vw,36px);letter-spacing:-.035em}
.more{display:inline-flex;align-items:center;gap:4px;font-size:16px;color:var(--muted);white-space:nowrap}a.more:hover{color:var(--fg)}

/* cards */
.cards{margin-top:56px;width:100%;display:grid;gap:28px 20px;text-align:start}
@media (min-width:640px){.cards{grid-template-columns:repeat(2,1fr)}}@media (min-width:1024px){.cards{grid-template-columns:repeat(3,1fr)}}
.card .media{aspect-ratio:4/3;border-radius:20px;display:flex;align-items:center;justify-content:center;padding:28px}
.card:hover .mock{transform:translateY(-3px)}
.caption{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:14px}
.caption b{font-size:17px;font-weight:500;letter-spacing:-.01em}
.caption span{font:14px var(--font-mono);color:var(--faint)}

/* UI mocks floating on art */
.mock{width:100%;max-width:300px;border-radius:14px;background:rgba(10,10,14,.58);backdrop-filter:blur(16px);box-shadow:0 24px 60px -24px rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,255,255,.12);color:#fff;transition:transform .3s;overflow:hidden}
.m-bar{display:flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-bottom:1px solid rgba(255,255,255,.08)}
.m-bar i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.22)}
.m-bar em{margin-inline-start:8px;font:normal 10.5px var(--font-mono);color:rgba(255,255,255,.6)}
.m-body{padding:14px}
.ln{height:7px;border-radius:4px;background:rgba(255,255,255,.16);margin-top:8px}
.ln.h{height:12px;width:62%;background:rgba(255,255,255,.75);margin-top:0}
.m-url{display:flex;align-items:center;height:30px;padding:0 10px;border-radius:9px;background:rgba(255,255,255,.08);font:11.5px var(--font-mono);color:rgba(255,255,255,.55);margin-top:8px}
.m-url:first-child{margin-top:0}.m-url b{font-weight:500;color:#fff;background:rgba(255,255,255,.16);padding:2px 6px;border-radius:6px;margin-inline-start:2px}
.m-layout{display:grid;grid-template-columns:70px 1fr;gap:8px;padding:10px}
.m-side{border-radius:8px;background:rgba(255,255,255,.06);padding:8px}
.m-side .ln{height:5px;margin-top:7px}.m-side .ln:first-child{margin-top:0;background:rgba(255,255,255,.4)}
.m-page{border-radius:8px;padding:10px;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55);background:rgba(255,255,255,.06)}
.m-doc{display:grid;grid-template-columns:1fr 54px;gap:10px;padding:14px}
.m-h{font:600 15px var(--font-sans);letter-spacing:-.02em}
.m-code{margin-top:10px;border-radius:7px;background:rgba(0,0,0,.45);padding:8px;font:10px/1.6 var(--font-mono);color:rgba(255,255,255,.7)}
.m-code .k{color:#c4b5fd}
.m-toc .ln{height:5px;margin-top:6px}
.m-term{padding:12px 14px;font:11px/1.75 var(--font-mono);color:rgba(255,255,255,.7)}
.m-term .p{color:rgba(255,255,255,.4)}.m-term .ok{color:#7dd3fc}
.m-404{padding:22px 14px;text-align:center}
.m-404 b{display:block;font-size:64px;line-height:1;font-weight:700;letter-spacing:-.05em;color:transparent;-webkit-text-stroke:1.5px rgba(255,255,255,.85)}
.m-404 span{display:inline-block;margin-top:10px;font:11px var(--font-mono);padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.12);color:rgba(255,255,255,.8)}

/* joined panel */
.joined{display:grid;border-radius:24px;background:var(--soft);overflow:hidden}
@media (min-width:900px){.joined{grid-template-columns:repeat(3,1fr)}}
.col{padding:22px 22px 24px;border-top:1px solid var(--line)}
.col:first-child{border-top:0}
@media (min-width:900px){.col{border-top:0;border-inline-start:1px solid var(--line)}.col:first-child{border-inline-start:0}}
.col-head{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:500;margin-bottom:16px}
.col-head span{font:13px var(--font-mono);color:var(--faint);font-weight:400}
.items{display:grid;gap:8px}
.item{display:flex;align-items:center;justify-content:space-between;gap:10px;height:42px;padding:0 14px;border-radius:12px;background:var(--bg);font:13px var(--font-mono)}
.item .tag{font:12px var(--font-sans);color:var(--muted)}
.item .tag.ok::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--ok);margin-inline-end:6px;vertical-align:1px}
.empty{font-size:14px;color:var(--faint);padding:10px 2px}

/* bento */
.bento{display:grid;border-radius:24px;overflow:hidden;box-shadow:inset 0 0 0 1px var(--line);background:var(--line);gap:1px}
@media (min-width:640px){.bento{grid-template-columns:repeat(2,1fr)}}@media (min-width:1024px){.bento{grid-template-columns:repeat(4,1fr)}}
.cell{background:var(--bg);padding:20px 20px 24px}
.vis{height:132px;border-radius:14px;background:var(--soft);display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;padding:12px;font:15px var(--font-mono);color:var(--fg)}
.vis .chip{padding:5px 10px;border-radius:8px;background:var(--soft-2);font-size:12.5px;color:var(--muted)}
.vis .chip.on{background:var(--primary);color:var(--primary-fg)}
.vis .big{font-size:22px;letter-spacing:-.02em}
.vis .dim{color:var(--faint)}
.bars{width:72%;display:grid;gap:7px}.bars i{display:block;height:8px;border-radius:4px;background:var(--soft-2);overflow:hidden;position:relative}
.bars i::after{content:"";position:absolute;inset:0;width:var(--w);border-radius:4px;background:var(--fg);opacity:.85;animation:fill 2.6s ease-in-out infinite alternate}
@keyframes fill{from{width:8%}to{width:var(--w)}}
@media (prefers-reduced-motion:reduce){.bars i::after{animation:none}}
.cell h3{margin:18px 0 0;font-size:16px;font-weight:500;letter-spacing:-.01em}
.cell p{margin:6px 0 0;font-size:14px;line-height:1.5;color:var(--muted)}

/* overview */
.band{margin:4px 12px 0;border-radius:32px}
.band-in{max-width:1200px;margin:0 auto;padding:72px 24px 64px}@media (min-width:768px){.band-in{padding:88px 32px 72px}}
.band h1{margin:22px 0 0;font-size:clamp(40px,5vw,68px);line-height:1;font-weight:600;letter-spacing:-.045em}
.band .lede{margin:18px 0 0;max-width:34rem;font-size:18px;line-height:1.6;color:rgba(255,255,255,.72)}
.band .lede code{font:.86em var(--font-mono);background:rgba(255,255,255,.12);padding:2px 7px;border-radius:7px;color:#fff}
.stats{display:grid;grid-template-columns:repeat(2,1fr);gap:1px;margin-top:40px;border-radius:18px;overflow:hidden;background:rgba(255,255,255,.12);max-width:720px}
@media (min-width:640px){.stats{grid-template-columns:repeat(4,1fr)}}
.stat{padding:16px 18px;background:rgba(10,10,16,.5);backdrop-filter:blur(10px)}
.stat b{display:block;font-size:26px;font-weight:600;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.stat span{display:block;margin-top:2px;font-size:13px;color:rgba(255,255,255,.62)}
.panel{border-radius:24px;background:var(--soft);overflow:hidden}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:14.5px}
th{text-align:start;font-weight:500;font-size:13px;color:var(--faint);padding:16px 20px 12px;white-space:nowrap}
td{padding:13px 20px;border-top:1px solid var(--line);vertical-align:middle}
td.m{font:13.5px var(--font-mono)}td.f{font:13px var(--font-mono);color:var(--faint)}
td a{text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:4px}td a:hover{text-decoration-color:currentColor}
.tag2{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:999px;background:var(--soft-2);font-size:12.5px;color:var(--muted);white-space:nowrap}
.tag2.ok::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ok)}
.two{display:grid;gap:20px}@media (min-width:900px){.two{grid-template-columns:1fr 1fr}}
.kv{display:grid;grid-template-columns:minmax(130px,max-content) 1fr}
.kv div{padding:14px 20px;border-top:1px solid var(--line);font-size:14.5px}
.kv div:nth-child(-n+2){border-top:0}.kv div:nth-child(odd){color:var(--muted)}.kv .v{font:13.5px var(--font-mono)}
.note{margin:18px 0 0;font-size:14px;color:var(--faint)}
.note code{font:.9em var(--font-mono);color:var(--muted)}

footer{margin-top:120px;border-top:1px solid var(--line)}
.foot{display:flex;flex-wrap:wrap;gap:10px 28px;justify-content:space-between;padding-block:28px 40px;font-size:14px;color:var(--faint)}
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
const CHECK = '<path d="M20 6 9 17l-5-5"/>';
const SUN =
  '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>';
const FILE =
  '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>';

/** Button content that swaps to "Copied" after a click. */
const copyLabel = (label: string, size = 16) =>
  `<span class="idle" style="display:inline-flex;align-items:center;gap:8px">${icon(COPY, size)}${esc(label)}</span><span class="done">${icon(CHECK, size)}Copied</span>`;

// ---------------------------------------------------------------------------
// Shell

const HEAD_SCRIPT = `(()=>{try{if(localStorage.getItem("ashlar-dev-theme")==="light")document.documentElement.dataset.theme="light"}catch{}})()`;

const BODY_SCRIPT = `
document.addEventListener("click",(e)=>{
  const copy=e.target.closest("[data-copy]");
  if(copy){navigator.clipboard?.writeText(copy.dataset.copy).then(()=>{copy.dataset.done="";setTimeout(()=>delete copy.dataset.done,1600)});return}
  if(e.target.closest("[data-theme-toggle]")){
    const root=document.documentElement;
    if(root.dataset.theme==="light")delete root.dataset.theme;else root.dataset.theme="light";
    try{localStorage.setItem("ashlar-dev-theme",root.dataset.theme||"dark")}catch{}
  }
});`;

function layout(ctx: PageContext, title: string, main: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><script>${HEAD_SCRIPT}</script><style>${style()}</style></head><body>
<header class="nav"><div class="nav-in">
<a class="brand" href="/">${ctx.mark(24)}<span>AshlarJS</span><span class="ver hide-sm">v${esc(ctx.ashlarVersion)}</span></a>
<div class="nav-r">
<button class="ghost icon" type="button" data-theme-toggle aria-label="Toggle light mode">${icon(SUN, 18)}</button>
<a class="pill-btn" href="${ctx.overviewPath}">Dev overview</a>
</div></div></header>
<main>${main}</main>
<footer><div class="wrap foot"><span>Served by the AshlarJS dev server. Nothing on this page ships in a build.</span><span class="mono">ashlarjs ${esc(ctx.ashlarVersion)}</span></div></footer>
<script>${BODY_SCRIPT}</script></body></html>`;
}

const solidVersion = (ctx: PageContext) => ctx.versions.find(([n]) => n === "solid-js")?.[1];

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
    mock: `<div class="mock"><div class="m-doc"><div><div class="m-h"># Guide</div><div class="ln" style="width:94%"></div><div class="ln" style="width:80%"></div><div class="m-code"><span class="k">pnpm</span> add ashlarjs</div></div><div class="m-toc"><div class="ln" style="background:rgba(255,255,255,.5)"></div><div class="ln"></div><div class="ln"></div><div class="ln" style="width:70%"></div></div></div></div>`,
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
  const solid = solidVersion(ctx);
  const main = `
<section class="hero" data-aurora="hero"><div class="hero-in">
  <div>
    <span class="status"><span class="dot"></span>Dev server running${solid ? `<span class="sep"></span>Solid ${esc(solid)}` : ""}<span class="sep"></span>${esc(ctx.options.deploy)}</span>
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

<section class="section"><div class="wrap center">
  <h2>Every route is a file.</h2>
  <p class="sub">Drop a file in <code>${esc(dir)}</code> and it is a URL. Brackets make parameters, folders make layouts, and a <code>.ts</code> file answers requests.</p>
  <div class="cards">${CONVENTION_CARDS.map(
    (c, i) =>
      `<article class="card"><div class="media" data-aurora="card-${i + 1}">${c.mock}</div><div class="caption"><b>${esc(c.file)}</b><span>${esc(c.url)}</span></div></article>`,
  ).join("")}</div>
</div></section>

<section class="section"><div class="wrap">
  <div class="row-head"><h2>This project</h2><a class="more" href="${ctx.overviewPath}">Open overview ${icon(CHEVRON, 16)}</a></div>
  ${projectPanel(ctx)}
</div></section>

<section class="section"><div class="wrap">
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
  const solid = solidVersion(ctx);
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
        `<tr><td class="m">${esc(r.from)}</td><td class="m" style="color:var(--muted)">${esc(r.to)}</td><td><span class="tag2">${r.status}</span></td></tr>`,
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
  <span class="status"><span class="dot"></span>Dev server running${solid ? `<span class="sep"></span>Solid ${esc(solid)}` : ""}</span>
  <h1>Dev overview</h1>
  <p class="lede">What the file router sees, how each route renders, and the config <code>ashlar build</code> will use. Reload to refresh.</p>
  <div class="stats">${stats.map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div>
</div></section>

<section class="section" style="padding-top:88px"><div class="wrap">
  <div class="row-head"><h2>Routes</h2><span class="more">${rows.length} files</span></div>
  <div class="panel scroll"><table>
    <thead><tr><th>URL</th><th>Kind</th><th>Render</th><th>File</th></tr></thead>
    <tbody>${routeRows || `<tr><td colspan="4" style="color:var(--muted)">No routes yet. Add a file under <code>${esc(options.routesDir)}</code>.</td></tr>`}</tbody>
  </table></div>
  <p class="note">Render modes are read from each route's source (<code>ssg()</code>, <code>ssr()</code>, <code>prerender</code>). <code>ashlar build</code> prints the authoritative list.</p>
</div></section>
${
  redirectRows
    ? `<section class="section" style="padding-top:88px"><div class="wrap">
  <div class="row-head"><h2>Redirects</h2><span class="more">${options.redirects.length} rules</span></div>
  <div class="panel scroll"><table><thead><tr><th>From</th><th>To</th><th>Status</th></tr></thead><tbody>${redirectRows}</tbody></table></div>
</div></section>`
    : ""
}
<section class="section" style="padding-top:88px"><div class="wrap">
  <div class="row-head"><h2>Config and versions</h2></div>
  <div class="two"><div class="panel">${kv(config)}</div><div class="panel">${kv([["ashlarjs", ctx.ashlarVersion], ...ctx.versions])}</div></div>
</div></section>`;
  return layout(ctx, "AshlarJS dev overview", main);
}
