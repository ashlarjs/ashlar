export type DocMeta = { title: string; summary: string; code: string };

export const DOCS: Record<string, DocMeta> = {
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
