#!/usr/bin/env node
import { prerender } from "./prerender.ts";

const [command = "help", ...args] = process.argv.slice(2);

if (command === "build") {
  const result = await prerender({ skipBuild: args.includes("--skip-build") });
  if (result.warnings.length > 0 && args.includes("--strict")) process.exit(1);
} else {
  console.log(
    "Usage: ashlar build [--skip-build] [--strict]\n\nDev and preview use Vite directly: `vite`, `vite preview`.",
  );
  process.exit(command === "help" ? 0 : 1);
}
