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

const eyebrow = "font-mono text-[0.6875rem] uppercase tracking-[0.22em] text-muted-foreground";

export default function Home() {
  return (
    <div class="min-h-svh bg-background">
      <Title>Quartzdocs · Documentation sites on AshlarJS</Title>
      <Meta name="description" content="Documentation sites on AshlarJS, with AshlarUI." />
      <SiteHeader />
      <main class="mx-auto flex max-w-5xl flex-col gap-24 px-5 pt-16 pb-24 sm:px-8 lg:pt-24">
        <section class="flex flex-col gap-8">
          <span class={eyebrow}>Quartzdocs · Documentation sites</span>
          <h1 class="font-serif text-6xl leading-[0.95] font-normal tracking-[-0.025em] text-balance sm:text-7xl lg:text-8xl">
            Documentation,
            <br />
            <em class="italic">quietly composed.</em>
          </h1>
          <p class="max-w-xl text-lg text-pretty text-muted-foreground">
            Quartzdocs turns a folder of MDX files into a docs site: navigation, search, an outline
            on every page, and Markdown copies for agents. It is a Solid 2 app on AshlarJS, dressed
            in AshlarUI, so a page can hold any live component.
          </p>
          <div class="flex flex-wrap items-center gap-3">
            <a
              href="/docs"
              class="flex h-10 items-center rounded-full bg-primary px-5 text-ui-lg font-medium text-primary-foreground outline-none transition-colors duration-instant hover:bg-primary-hover focus-key:focus-underline"
            >
              Read the docs
            </a>
            <a
              href="/docs/installation"
              class="flex h-10 items-center rounded-full border border-border-control/40 px-5 text-ui-lg font-medium outline-none transition-colors duration-instant hover:bg-fill-hover focus-key:focus-underline"
            >
              Create a site
            </a>
          </div>
          <div class="max-w-md">
            <PmCommand command="pnpm create ashlarjs my-docs" />
          </div>
        </section>

        <section class="grid gap-x-12 border-t border-border sm:grid-cols-2">
          <For each={FEATURES}>
            {(f, i) => (
              <div class="flex gap-6 border-b border-border py-8">
                <span class="pt-1.5 font-mono text-ui-sm text-muted-foreground">
                  {String(i() + 1).padStart(2, "0")}
                </span>
                <div class="flex flex-col gap-2">
                  <h2 class="font-serif text-3xl leading-tight font-normal tracking-[-0.01em]">
                    {f.title}
                  </h2>
                  <p class="text-pretty text-muted-foreground">{f.body}</p>
                </div>
              </div>
            )}
          </For>
        </section>

        <footer class={`flex flex-wrap items-center justify-between gap-4 ${eyebrow}`}>
          <span>Quartzdocs</span>
          <span>Built on AshlarJS · Dressed in AshlarUI</span>
        </footer>
      </main>
    </div>
  );
}
