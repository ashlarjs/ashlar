/**
 * Pure helpers behind `defineMessages` (ashlarjs/i18n): merging a locale's messages over the
 * default locale's, and loading lazy locales once. No Solid or router imports, so they run
 * anywhere (tests, the prerenderer, a Worker).
 */

type Fn = (...args: never[]) => unknown;

/** Every key optional, at every level; functions and arrays are replaced whole. */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Fn
    ? T[K]
    : T[K] extends readonly unknown[]
      ? T[K]
      : T[K] extends object
        ? DeepPartial<T[K]>
        : T[K];
};

/** One locale's messages: an object, or a function that loads one with a dynamic import. */
export type MessagesSource<M> =
  | DeepPartial<M>
  | (() => Promise<DeepPartial<M> | { default: DeepPartial<M> }>);

const isPlain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

/** `over` on top of `base`, key by key. `undefined` keeps the base value. */
export function mergeMessages<M>(base: M, over: DeepPartial<M> | undefined): M {
  if (!over) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(over)) {
    if (value === undefined) continue;
    const prev = out[key];
    out[key] = isPlain(prev) && isPlain(value) ? mergeMessages(prev, value) : value;
  }
  return out as M;
}

/**
 * Messages per locale, merged over the default locale's and cached. `load` returns the messages
 * synchronously when they are ready (the default locale, an object, or a lazy locale already
 * loaded), and a promise the first time a lazy locale is asked for.
 */
export function createMessageStore<M>(base: M, locales: Record<string, MessagesSource<M>>) {
  const ready = new Map<string, M>();
  const pending = new Map<string, Promise<M>>();

  function load(locale: string): M | Promise<M> {
    const hit = ready.get(locale);
    if (hit) return hit;
    const source = locales[locale];
    if (!source) return base;
    if (typeof source !== "function") {
      const merged = mergeMessages(base, source);
      ready.set(locale, merged);
      return merged;
    }
    let promise = pending.get(locale);
    if (!promise) {
      promise = source().then((mod) => {
        // A dynamic import gives a module namespace, which has a null prototype, so check for `default` directly.
        const dict = (
          mod && typeof mod === "object" && "default" in mod && isPlain(mod.default)
            ? mod.default
            : mod
        ) as DeepPartial<M>;
        const merged = mergeMessages(base, dict);
        ready.set(locale, merged);
        pending.delete(locale);
        return merged;
      });
      pending.set(locale, promise);
    }
    return promise;
  }

  return {
    load,
    /** Load every lazy locale now, e.g. before prerendering. */
    preload: (list: readonly string[] = Object.keys(locales)) =>
      Promise.all(list.map((l) => load(l))).then(() => undefined),
  };
}
