import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { outputPath } from "../src/output-path.ts";
import { collectPrecacheUrls, normalizePwa } from "../src/pwa-core.ts";

test("files are named by the decoded URL", () => {
  assert.equal(outputPath("/"), "");
  assert.equal(outputPath("/docs/button/"), "docs/button");
  assert.equal(outputPath("/blog/%E4%BD%A0%E5%A5%BD"), "blog/你好");
  assert.equal(outputPath("/a%20b.md"), "a b.md");
});

test("an encoded slash does not name another folder, and a stray % is kept", () => {
  assert.equal(outputPath("/a%2Fb"), "a%2Fb");
  assert.equal(outputPath("/..%2F..%2Fetc"), "..%2F..%2Fetc");
  assert.equal(outputPath("/100%"), "100%");
});

test("the precache finds a non-ASCII page", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ashlar-path-"));
  fs.mkdirSync(path.join(dir, "你好"));
  fs.writeFileSync(path.join(dir, "你好/index.html"), "<h1>你好</h1>");
  const url = "/%E4%BD%A0%E5%A5%BD";
  const { entries } = collectPrecacheUrls(dir, normalizePwa({ manifest: { name: "T" } })!, [url]);
  assert.ok(entries.some(([u, revision]) => u === url && revision));
});
