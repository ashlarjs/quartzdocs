import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { PmCommand, SiteHeader } from "quartzdocs";
import { For } from "solid-js";

export const route = defineFileRoute("/", { info: ssg() });

const FEATURES = [
  {
    title: "Pages are MDX files",
    body: "Write src/routes/docs/*.mdx. Frontmatter sets the title, group and order; the sidebar, search, outline and pager follow.",
  },
  {
    title: "AshlarUI throughout",
    body: "The header, sidebar, search, outline and code blocks are AshlarUI components, so the docs match the product they document.",
  },
  {
    title: "Markdown for agents",
    body: "Every page also ships as Markdown, with llms.txt and llms-full.txt, so assistants read the docs as you wrote them.",
  },
  {
    title: "Static by default",
    body: "Built on AshlarJS: every page is prerendered and hydrates in the browser. Deploy to any static host, a Node server or Cloudflare.",
  },
];

export default function Home() {
  return (
    <div class="min-h-svh bg-background">
      <Title>Quartzdocs · Documentation sites on AshlarJS</Title>
      <Meta name="description" content="Documentation sites on AshlarJS, with AshlarUI." />
      <SiteHeader />
      <main class="mx-auto flex max-w-5xl flex-col gap-16 px-5 pt-20 pb-24 sm:px-8">
        <section class="flex max-w-2xl flex-col gap-6">
          <h1 class="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Documentation sites on AshlarJS, with AshlarUI
          </h1>
          <p class="text-lg text-pretty text-muted-foreground">
            Quartzdocs turns a folder of MDX files into a docs site: navigation, search, an outline
            on every page, and Markdown copies for agents. It is a Solid 2 app underneath, so a page
            can hold any live component.
          </p>
          <div class="flex flex-wrap items-center gap-3">
            <a
              href="/docs"
              class="flex h-9 items-center rounded-full bg-foreground px-4 text-ui-lg font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline"
            >
              Read the docs
            </a>
            <a
              href="/docs/installation"
              class="flex h-9 items-center rounded-full bg-secondary px-4 text-ui-lg font-medium outline-none hover:bg-fill-active focus-key:focus-underline"
            >
              Create a site
            </a>
          </div>
          <div class="max-w-md">
            <PmCommand command="pnpm create ashlarjs my-docs" />
          </div>
        </section>
        <section class="grid gap-3 sm:grid-cols-2">
          <For each={FEATURES}>
            {(f) => (
              <div class="flex flex-col gap-1.5 rounded-2xl bg-shell p-5">
                <h2 class="text-ui-lg font-semibold">{f.title}</h2>
                <p class="text-ui text-muted-foreground">{f.body}</p>
              </div>
            )}
          </For>
        </section>
      </main>
    </div>
  );
}
