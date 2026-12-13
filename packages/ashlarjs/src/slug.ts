/**
 * The heading id AshlarJS gives an MDX heading: lower case, letters, numbers and
 * dashes. Shared by the MDX compiler (remarkAshlarToc) and `ashlarjs/content`,
 * so an index built from the files links to the ids the pages render.
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** Ids for headings in document order; repeats get `-1`, `-2`, as remarkAshlarToc does. */
export function createSlugger() {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = slugify(text) || "section";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count > 0 ? `${base}-${count}` : base;
  };
}
