import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
const client = path.resolve("dist/client");
const { handleRequest } = await import(path.resolve("dist/server/server.js"));
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://l");
  const c = [path.join(client, url.pathname), path.join(client, url.pathname, "index.html")].find(
    (f) => fs.existsSync(f) && fs.statSync(f).isFile(),
  );
  if (c) {
    res.writeHead(200, {
      "content-type": c.endsWith(".js")
        ? "text/javascript"
        : c.endsWith(".css")
          ? "text/css"
          : "text/html",
    });
    return res.end(fs.readFileSync(c));
  }
  const r = await handleRequest(new Request(url));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
});
await new Promise((r) => server.listen(4403, r));
const b = await chromium.launch({ channel: "chrome", headless: true });
for (const u of ["/docs/button", "/guide", "/"]) {
  const p = await b.newPage();
  p.on(
    "console",
    (m) =>
      m.type() === "error" &&
      !m.text().includes("Failed to load resource") &&
      console.log(u, "console", m.text().slice(0, 160)),
  );
  await p.goto("http://localhost:4403" + u);
  await p.waitForTimeout(1000);
  await p.close();
}
console.log("done");
await b.close();
server.close();
