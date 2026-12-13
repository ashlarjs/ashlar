import { Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";
import { DocsShell } from "quartzdocs";

// Matches every URL no other route does, and answers with status 404.
export const route = { preload: () => httpStatus(404) };

export default function NotFound() {
  const location = useLocation();
  return (
    <DocsShell>
      <Title>Not found · AshlarJS</Title>
      <section class="mx-auto flex max-w-xl flex-col gap-3 px-5 py-24 text-center">
        <h1 class="text-3xl font-semibold tracking-tight">Not found</h1>
        <p class="text-muted-foreground">
          Nothing lives at <code class="font-mono text-foreground">{location.pathname}</code>.
        </p>
        <a href="/docs" class="text-ui font-medium underline underline-offset-4">
          Go to the docs
        </a>
      </section>
    </DocsShell>
  );
}
