import { quartzdocs } from "quartzdocs/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    quartzdocs({
      title: "AshlarJS",
      description: "The Solid 2 framework for sites that render on the server and hydrate.",
      // On AshlarUI's domain until AshlarJS gets its own (cloudflare.config.ts).
      siteUrl: "https://js.ashlarui.com",
      github: "https://github.com/ashlarjs/ashlar",
      logo: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M30.6 8.5 9 56h15.5l6.1-13.6z" fill="currentColor"/><path d="M33.4 8.5 55 56H39.5l-6.1-13.6z" fill="currentColor" opacity=".42"/></svg>`,
      links: [
        { title: "Docs", href: "/docs" },
        { title: "Reference", href: "/docs/reference/configuration" },
        { title: "AI", href: "/docs/using-with-ai" },
      ],
      groups: [
        { title: "Getting started", icon: "book" },
        { title: "Routing", icon: "navigation" },
        { title: "Server", icon: "terminal" },
        { title: "Content", icon: "type" },
        { title: "Deploy", icon: "server" },
        { title: "Reference", icon: "code" },
      ],
      ashlar: { deploy: "static" },
    }),
  ],
  // file-routes.d.ts is generated on every dev and build run.
  fmt: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
  lint: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
});
