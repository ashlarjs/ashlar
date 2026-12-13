import { createSignal } from "solid-js";
import { Badge } from "@ashlar-ui/ui/components/badge";
import { Button } from "@ashlar-ui/ui/components/button";

export function LiveCounter(props: { label?: string }) {
  const [count, setCount] = createSignal(0);
  return (
    <div class="my-5 inline-flex flex-wrap items-center gap-3 surface-card px-4 py-3">
      <Badge variant="success-soft" live>
        SolidJS 2
      </Badge>
      <span class="text-ui text-muted-foreground">
        {props.label ?? "Live AshlarUI component inside MDX"}
      </span>
      <Button size="sm" onClick={() => setCount((c) => c + 1)}>
        Count: {count()}
      </Button>
    </div>
  );
}
