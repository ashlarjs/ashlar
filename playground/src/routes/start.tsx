import { query } from "@solidjs/router";
import { defineFileRoute } from "@solidjs/router/fs";
import { redirect } from "@solidjs/web";
import { ssg } from "ashlarjs";

// A page-level redirect: a guard query that redirects, started by preload.
// Router 2.0.1 answers query redirects with 302 whatever status you pass;
// permanent moves belong in `ashlar({ redirects })`.
const guard = query(async () => redirect("/guide", 301), "start-guard");

export const route = defineFileRoute("/start", {
  preload: () => guard(),
  info: ssg(),
});

export default function Start() {
  guard();
  return null;
}
