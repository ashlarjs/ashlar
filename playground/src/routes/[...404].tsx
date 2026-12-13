import { Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";

export const route = { preload: () => httpStatus(404) };

export default function NotFound() {
  const location = useLocation();
  return (
    <div class="p-10 text-center text-ui text-muted-foreground">
      <Title>Not found · AshlarJS</Title>
      404 — Route <code class="font-mono text-foreground">{location.pathname}</code> not found.
    </div>
  );
}
