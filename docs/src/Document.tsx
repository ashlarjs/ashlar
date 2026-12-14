import { HydrationScript } from "@solidjs/web";
import { ThemeScript } from "quartzdocs";
import type { ParentProps } from "solid-js";

export default function Document(props: ParentProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="alternate" type="text/plain" title="LLMs Index" href="/llms.txt" />
        <ThemeScript />
        <HydrationScript />
      </head>
      <body class="bg-background font-sans text-foreground antialiased">{props.children}</body>
    </html>
  );
}
