import { Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";
import { paths } from "../router";

// Matches every URL no other route does, and answers with status 404.
export const route = { preload: () => httpStatus(404) };

export default function NotFound() {
  const location = useLocation();
  return (
    <section class="hero">
      <Title>Not found</Title>
      <div class="eyebrow">
        <span>404</span>
      </div>
      <h1>Not found</h1>
      <p class="lede">
        Nothing lives at <code>{location.pathname}</code>.
      </p>
      <div class="actions">
        <a class="button button-secondary" href={paths()}>
          Back home
        </a>
      </div>
    </section>
  );
}
