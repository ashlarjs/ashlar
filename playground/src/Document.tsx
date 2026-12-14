import { HydrationScript } from "@solidjs/web";
import { documentLocale } from "ashlarjs/i18n";
import { PwaHead } from "ashlarjs/pwa";
import type { ParentProps } from "solid-js";

export default function Document(props: ParentProps) {
  return (
    <html lang={documentLocale()} class="dark">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <PwaHead />
        <HydrationScript />
      </head>
      <body class="bg-[#0e0e0d] text-neutral-100 antialiased selection:bg-white/20">
        {props.children}
      </body>
    </html>
  );
}
