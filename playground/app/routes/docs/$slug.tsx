import { createSignal, Loading, Match, Show, Switch } from "solid-js";
import { z } from "zod";
import { defineRoute, useSearchParam, createQuery, invalidateQueries } from "ashlarjs";
import { Alert, AlertAction, AlertContent, AlertDescription, AlertTitle } from "@ashlar-ui/ui/components/alert";
import { Button } from "@ashlar-ui/ui/components/button";
import { Calendar } from "@ashlar-ui/ui/components/calendar";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardPanel, CardTitle } from "@ashlar-ui/ui/components/card";
import { SegmentedControl } from "@ashlar-ui/ui/components/segmented-control";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ashlar-ui/ui/components/tabs";
import { WindowFrame, WindowFrameBar, WindowFrameBody, WindowFrameTitle } from "@ashlar-ui/ui/components/window-frame";
import { CodeIcon, EyeIcon, MaximizeIcon, MonitorIcon, SmartphoneIcon, TabletIcon } from "@ashlar-ui/ui/icons";

const searchSchema = z.object({
  device: z.enum(["fit", "desktop", "tablet", "mobile"]).catch("fit"),
  view: z.enum(["preview", "code"]).catch("preview"),
});

type Device = "fit" | "desktop" | "tablet" | "mobile";

type DocData = {
  slug: string;
  title: string;
  summary: string;
  code: string;
  loadedAt: string;
};

const DOCS: Record<string, { title: string; summary: string; code: string }> = {
  button: {
    title: "Button",
    summary: "Triggers an action. Flat, borderless-first tonal hierarchy.",
    code: `import { Button } from "@ashlar-ui/ui/components/button";\n\nexport default () => (\n  <div class="flex flex-wrap gap-2">\n    <Button>Save changes</Button>\n    <Button variant="secondary">Cancel</Button>\n    <Button variant="ghost">More</Button>\n    <Button variant="destructive">Delete</Button>\n  </div>\n);`,
  },
  calendar: {
    title: "Calendar",
    summary: "A month grid for picking a date or a range.",
    code: `import { createSignal } from "solid-js";\nimport { Calendar } from "@ashlar-ui/ui/components/calendar";\n\nexport default () => {\n  const [date, setDate] = createSignal<Date | null>(new Date());\n  return <Calendar value={date()} onChange={setDate} />;\n};`,
  },
  tabs: {
    title: "Tabs",
    summary: "Spring-gliding pill indicator with pixel-exact clip-path color sweep.",
    code: `import { Tabs, TabsList, TabsTab, TabsPanel } from "@ashlar-ui/ui/components/tabs";\n\nexport default () => (\n  <Tabs defaultValue="chat">\n    <TabsList>\n      <TabsTab value="chat">Chat</TabsTab>\n      <TabsTab value="tasks">Tasks</TabsTab>\n      <TabsTab value="stats">Stats</TabsTab>\n    </TabsList>\n    <TabsPanel value="chat">Conversations with your agent.</TabsPanel>\n  </Tabs>\n);`,
  },
  card: {
    title: "Card",
    summary: "Groups related content and actions on borderless tonal surfaces.",
    code: `import { Card, CardPanel, CardHeader, CardTitle, CardDescription, CardFooter } from "@ashlar-ui/ui/components/card";\n\nexport default () => (\n  <Card variant="inset">\n    <CardPanel>\n      <CardHeader>\n        <CardTitle>Pro</CardTitle>\n        <CardDescription>Unlimited agents, priority runs.</CardDescription>\n      </CardHeader>\n    </CardPanel>\n  </Card>\n);`,
  },
  alert: {
    title: "Alert",
    summary: "An inline borderless callout with semantic icon tone.",
    code: `import { Alert, AlertContent, AlertTitle, AlertDescription } from "@ashlar-ui/ui/components/alert";\n\nexport default () => (\n  <Alert variant="success">\n    <AlertContent>\n      <AlertTitle>Order placed</AlertTitle>\n      <AlertDescription>Arrives Thursday.</AlertDescription>\n    </AlertContent>\n  </Alert>\n);`,
  },
};

export const Route = defineRoute({
  mode: "ssg",
  search: searchSchema,
  staticPaths: () => Object.keys(DOCS).map((slug) => ({ slug })),
  head: ({ data }) => ({
    title: `${data.title} — AshlarUI · AshlarJS`,
    description: data.summary,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: data.title,
      description: data.summary,
    },
  }),
  loader: async ({ params }) => {
    await new Promise((r) => setTimeout(r, 40));
    const meta = DOCS[params.slug] ?? {
      title: params.slug,
      summary: "Dynamic AshlarJS route.",
      code: `// ${params.slug}`,
    };
    return {
      slug: params.slug,
      ...meta,
      loadedAt: new Date().toLocaleTimeString(),
    } satisfies DocData;
  },
  component: DocDetailPage,
});

function LiveDemo(props: { slug: string }) {
  const [date, setDate] = createSignal<Date | null>(new Date());
  return (
    <Switch fallback={<div class="text-ui text-muted-foreground">Select a component from the sidebar.</div>}>
      <Match when={props.slug === "button"}>
        <div class="flex flex-wrap items-center justify-center gap-2.5">
          <Button>Save changes</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="ghost">More</Button>
          <Button variant="destructive">Delete</Button>
        </div>
      </Match>
      <Match when={props.slug === "calendar"}>
        <div class="flex flex-col items-center gap-3 surface-card p-4">
          <Calendar value={date()} onChange={setDate} />
          <p class="text-ui-xs text-muted-foreground">{date()?.toDateString() ?? "No date"}</p>
        </div>
      </Match>
      <Match when={props.slug === "tabs"}>
        <Tabs defaultValue="chat" class="flex flex-col items-center gap-4">
          <TabsList>
            <TabsTab value="chat">Chat</TabsTab>
            <TabsTab value="tasks">Tasks</TabsTab>
            <TabsTab value="stats">Stats</TabsTab>
          </TabsList>
          <TabsPanel value="chat" class="text-ui text-muted-foreground">
            Conversations with your SolidJS 2 agent.
          </TabsPanel>
          <TabsPanel value="tasks" class="text-ui text-muted-foreground">
            Everything running in the background.
          </TabsPanel>
          <TabsPanel value="stats" class="text-ui text-muted-foreground">
            Zero-island fine-grained updates at 60fps.
          </TabsPanel>
        </Tabs>
      </Match>
      <Match when={props.slug === "card"}>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Weekly digest</CardTitle>
              <CardDescription>Sales, stock and open tasks, every Monday.</CardDescription>
            </CardHeader>
            <CardFooter class="justify-end">
              <Button variant="secondary" size="sm">Edit</Button>
              <Button size="sm">Run now</Button>
            </CardFooter>
          </Card>
          <Card variant="inset">
            <CardPanel>
              <CardHeader>
                <CardTitle>Pro</CardTitle>
                <CardDescription>Unlimited agents, priority runs.</CardDescription>
              </CardHeader>
              <CardContent>
                <div class="text-3xl font-bold tracking-tight">$24/mo</div>
              </CardContent>
            </CardPanel>
            <CardFooter class="justify-between py-2.5">
              <span class="text-ui-xs text-muted-foreground">Billed yearly</span>
              <Button size="sm">Upgrade</Button>
            </CardFooter>
          </Card>
        </div>
      </Match>
      <Match when={props.slug === "alert"}>
        <div class="flex w-full max-w-md flex-col gap-3">
          <Alert variant="success">
            <AlertContent>
              <AlertTitle>Order placed</AlertTitle>
              <AlertDescription>Arrives Thursday. The receipt is in your inbox.</AlertDescription>
            </AlertContent>
          </Alert>
          <Alert variant="warning">
            <AlertContent>
              <AlertTitle>Card expires soon</AlertTitle>
              <AlertDescription>Update it before Nov 1 to keep renewals running.</AlertDescription>
            </AlertContent>
            <AlertAction>
              <Button variant="secondary" size="sm">Update</Button>
            </AlertAction>
          </Alert>
          <Alert variant="destructive">
            <AlertContent>
              <AlertTitle>Sync failed</AlertTitle>
              <AlertDescription>We couldn't reach your bank. Try again in a moment.</AlertDescription>
            </AlertContent>
          </Alert>
        </div>
      </Match>
    </Switch>
  );
}

const VIEWPORTS: Record<Device, string> = { fit: "100%", desktop: "1024px", tablet: "768px", mobile: "390px" };

function DocDetailPage(props: { data: () => DocData }) {
  const [device, setDevice] = useSearchParam<Device>("device", "fit");
  const [view, setView] = useSearchParam<"preview" | "code">("view", "preview");

  const liveStats = createQuery({
    key: () => ["component-metrics", props.data().slug],
    fn: async () => {
      await new Promise((r) => setTimeout(r, 40));
      return {
        downloads: 1200 + Math.floor(Math.random() * 800),
        refreshedAt: new Date().toLocaleTimeString(),
      };
    },
  });

  return (
    <div class="flex flex-col gap-6">
      <div>
        <div class="font-mono text-ui-xs text-muted-foreground">
          /docs/{props.data().slug} · loader cached at {props.data().loadedAt}
        </div>
        <h1 class="mt-2 text-3xl font-semibold tracking-tight text-foreground">{props.data().title}</h1>
        <p class="mt-2 text-ui text-muted-foreground">{props.data().summary}</p>
      </div>

      {/* Real AshlarUI Tabs + SegmentedControl — synced with Standard Schema URL query params */}
      <Tabs value={view()} onChange={(v) => setView(v as "preview" | "code")} class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <TabsList size="sm">
            <TabsTab value="preview"><EyeIcon />Preview</TabsTab>
            <TabsTab value="code"><CodeIcon />Code</TabsTab>
          </TabsList>

          <Show when={view() === "preview"}>
            <SegmentedControl
              ariaLabel="Viewport"
              size="sm"
              value={device()}
              onChange={(d) => setDevice(d as Device)}
              options={[
                { value: "fit", ariaLabel: "Fit", label: <MaximizeIcon /> },
                { value: "desktop", ariaLabel: "Desktop", label: <MonitorIcon /> },
                { value: "tablet", ariaLabel: "Tablet", label: <TabletIcon /> },
                { value: "mobile", ariaLabel: "Mobile", label: <SmartphoneIcon /> },
              ]}
            />
          </Show>
        </div>

        <TabsPanel value="preview">
          <div class="studio-stage flex min-h-72 justify-center overflow-auto rounded-2xl p-4 sm:p-6">
            <Show
              when={device() !== "fit"}
              fallback={
                <div class="flex w-full items-center justify-center py-6">
                  <LiveDemo slug={props.data().slug} />
                </div>
              }
            >
              <Show
                when={device() === "desktop"}
                fallback={
                  <div data-device={device()} style={{ "max-width": VIEWPORTS[device()] }} class="device-shell my-1 flex flex-col">
                    <div class="device-screen flex-1">
                      <div aria-hidden="true" class="relative flex shrink-0 items-center justify-between px-7 pt-3.5 pb-2.5 select-none">
                        <span class="text-ui-xs font-semibold tabular-nums text-foreground">9:41</span>
                        <Show when={device() === "mobile"}>
                          <span class="device-island" />
                        </Show>
                        <span class="flex items-center gap-1.5 text-foreground/85">
                          <svg width="24" height="11" viewBox="0 0 24 11" fill="none">
                            <rect x="0.6" y="0.6" width="19.8" height="9.8" rx="2.8" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.1" />
                            <rect x="2.2" y="2.2" width="16.6" height="6.6" rx="1.5" fill="#30d158" />
                            <path d="M21.8 3.6V7.4" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.4" stroke-linecap="round" />
                          </svg>
                        </span>
                      </div>
                      <div class="flex flex-1 items-center justify-center px-4 py-6">
                        <LiveDemo slug={props.data().slug} />
                      </div>
                      <div aria-hidden="true" class="flex shrink-0 justify-center pt-2 pb-2.5">
                        <span class={`device-home ${device() === "mobile" ? "w-28" : "w-36"}`} />
                      </div>
                    </div>
                  </div>
                }
              >
                <WindowFrame size="sm" style={{ "max-width": VIEWPORTS.desktop }} class="my-1 w-full bg-foreground/[0.07] dark:bg-white/[0.06]">
                  <WindowFrameBar>
                    <WindowFrameTitle align="center">1024px</WindowFrameTitle>
                  </WindowFrameBar>
                  <WindowFrameBody class="flex items-center justify-center px-6 py-10">
                    <LiveDemo slug={props.data().slug} />
                  </WindowFrameBody>
                </WindowFrame>
              </Show>
            </Show>
          </div>
        </TabsPanel>

        <TabsPanel value="code" class="rounded-2xl bg-shell p-5">
          <pre class="overflow-x-auto font-mono text-ui-xs leading-relaxed text-foreground">{props.data().code}</pre>
        </TabsPanel>
      </Tabs>

      {/* SolidJS 2 Native Query Cache Demo */}
      <div class="flex items-center justify-between surface-card px-5 py-3.5">
        <div class="text-ui-xs text-muted-foreground">
          Query Cache ({props.data().slug}):{" "}
          <span class="font-mono text-foreground">
            <Loading fallback={<span>loading…</span>}>
              {liveStats.data()?.downloads} installs · {liveStats.data()?.refreshedAt}
            </Loading>
          </span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => invalidateQueries(["component-metrics", props.data().slug])}>
          Invalidate Query
        </Button>
      </div>
    </div>
  );
}
