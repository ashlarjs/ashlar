export type HeadMeta = {
  name?: string;
  property?: string;
  content: string;
};

export type HeadLink = {
  rel: string;
  href: string;
  hreflang?: string;
};

export type HeadConfig = {
  title?: string;
  description?: string;
  canonical?: string;
  meta?: HeadMeta[];
  links?: HeadLink[];
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
};

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Serialize a HeadConfig into static HTML tags for SSG / SSR injection. */
export function renderHeadToString(head: HeadConfig | undefined): string {
  if (!head) return "";
  const tags: string[] = [];
  if (head.title) tags.push(`<title>${escapeHtml(head.title)}</title>`);
  if (head.description) {
    tags.push(`<meta name="description" content="${escapeAttr(head.description)}" data-ashlar-head />`);
  }
  if (head.canonical) {
    tags.push(`<link rel="canonical" href="${escapeAttr(head.canonical)}" data-ashlar-head />`);
  }
  for (const m of head.meta ?? []) {
    const key = m.property ? `property="${escapeAttr(m.property)}"` : `name="${escapeAttr(m.name ?? "")}"`;
    tags.push(`<meta ${key} content="${escapeAttr(m.content)}" data-ashlar-head />`);
  }
  for (const l of head.links ?? []) {
    const hl = l.hreflang ? ` hreflang="${escapeAttr(l.hreflang)}"` : "";
    tags.push(`<link rel="${escapeAttr(l.rel)}" href="${escapeAttr(l.href)}"${hl} data-ashlar-head />`);
  }
  if (head.jsonLd) {
    const items = Array.isArray(head.jsonLd) ? head.jsonLd : [head.jsonLd];
    for (const item of items) {
      tags.push(`<script type="application/ld+json" data-ashlar-head>${JSON.stringify(item)}</script>`);
    }
  }
  return tags.join("\n    ");
}

/** Synchronize document <head> on client-side route transitions. */
export function applyClientHead(head: HeadConfig | undefined) {
  if (typeof document === "undefined" || !head) return;
  if (head.title) document.title = head.title;

  for (const el of document.head.querySelectorAll("[data-ashlar-head]")) {
    el.remove();
  }

  const addMeta = (attrs: Record<string, string>) => {
    const el = document.createElement("meta");
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.setAttribute("data-ashlar-head", "");
    document.head.appendChild(el);
  };

  if (head.description) addMeta({ name: "description", content: head.description });
  for (const m of head.meta ?? []) {
    const attrs: Record<string, string> = { content: m.content };
    if (m.property) attrs.property = m.property;
    else if (m.name) attrs.name = m.name;
    addMeta(attrs);
  }

  const addLink = (l: HeadLink) => {
    const el = document.createElement("link");
    el.rel = l.rel;
    el.href = l.href;
    if (l.hreflang) el.hreflang = l.hreflang;
    el.setAttribute("data-ashlar-head", "");
    document.head.appendChild(el);
  };

  if (head.canonical) addLink({ rel: "canonical", href: head.canonical });
  for (const l of head.links ?? []) addLink(l);

  if (head.jsonLd) {
    const items = Array.isArray(head.jsonLd) ? head.jsonLd : [head.jsonLd];
    for (const item of items) {
      const s = document.createElement("script");
      s.type = "application/ld+json";
      s.setAttribute("data-ashlar-head", "");
      s.textContent = JSON.stringify(item);
      document.head.appendChild(s);
    }
  }
}
