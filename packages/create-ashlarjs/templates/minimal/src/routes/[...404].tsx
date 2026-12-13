import { Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";

// Matches every URL no other route does, and answers with status 404.
export const route = { preload: () => httpStatus(404) };

export default function NotFound() {
  const location = useLocation();
  return (
    <section class="hero">
      <Title>Not found</Title>
      <h1>Not found</h1>
      <p>
        Nothing lives at <code>{location.pathname}</code>.
      </p>
    </section>
  );
}
