import { Badge } from "@ashlar-ui/ui/components/badge";
import { useParams } from "@solidjs/router";
import { createSignal, type ParentProps } from "solid-js";

/**
 * Docs layout (paired with the docs/ directory): stays mounted across
 * /docs/button -> /docs/calendar and unmounts only when leaving /docs/*.
 */
export default function DocsLayout(props: ParentProps) {
  const params = useParams<{ slug?: string }>();
  const [notesSaved, setNotesSaved] = createSignal(0);

  return (
    <div class="flex flex-col gap-6">
      <div class="flex items-center justify-between rounded-2xl bg-shell px-4 py-2.5 text-ui-xs text-muted-foreground">
        <div class="flex items-center gap-2">
          <Badge size="sm" variant="info">
            Docs Nested Layout
          </Badge>
          <span class="font-mono">Components / {params.slug ?? "index"}</span>
        </div>
        <button
          type="button"
          data-testid="docs-layout-pin"
          onClick={() => setNotesSaved((n) => n + 1)}
          class="cursor-pointer rounded-full bg-secondary px-2.5 py-0.5 font-mono text-ui-2xs text-foreground transition hover:bg-accent"
        >
          Docs state: {notesSaved()}
        </button>
      </div>
      {props.children}
    </div>
  );
}
