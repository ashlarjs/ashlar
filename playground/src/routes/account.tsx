import { Title } from "@solidjs/meta";
import { useLocale } from "ashlarjs/i18n";
import { messages } from "../i18n/messages";

// Rendered on each request (no ssg()): with i18n.strategy "cookie" the server renders the
// language the reader chose, read from their cookie.
export default function AccountPage() {
  const t = messages.useT();
  const locale = useLocale();
  return (
    <div class="flex flex-col gap-3">
      <Title>Account · AshlarJS</Title>
      <h1 class="text-3xl font-semibold tracking-tight" data-testid="account-title">
        {t("home")}
      </h1>
      <p class="text-ui text-muted-foreground" data-testid="account-locale">
        {locale()}
      </p>
    </div>
  );
}
