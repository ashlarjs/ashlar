import { Title } from "@solidjs/meta";
import { httpStatus } from "@solidjs/web";

export const route = { preload: () => httpStatus(404) };

export default function NotFound() {
  return (
    <main id="page-404">
      <Title>Not found</Title>
      <h1>404</h1>
    </main>
  );
}
