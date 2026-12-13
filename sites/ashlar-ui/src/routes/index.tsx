import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { pages, PmCommand, SiteHeader } from "quartzdocs";
import { For } from "solid-js";

export const route = defineFileRoute("/", { info: ssg() });

const PRINCIPLES = [
  {
    title: "Open code",
    body: "A shadcn-compatible registry: add a component and its source lands in your project, yours to read and change.",
  },
  {
    title: "Desktop density",
    body: "32px controls, a 13px UI type scale and flat fills, for dense app screens rather than marketing pages.",
  },
  {
    title: "Tokens only",
    body: "Every colour, radius and shadow comes from the theme, in light and dark, under six accents.",
  },
  {
    title: "Solid 2 native",
    body: "Signals, async and @solidjs/web throughout. Nothing is a React port.",
  },
];

export default function Home() {
  const components = pages.filter((p) => p.group !== "Getting started").length;
  return (
    <div class="min-h-svh bg-background">
      <Title>AshlarUI · Solid 2 components for dense apps</Title>
      <Meta name="description" content="Solid 2 components for dense, desktop-first apps." />
      <SiteHeader />
      <main class="mx-auto flex max-w-5xl flex-col gap-16 px-5 pt-20 pb-24 sm:px-8">
        <section class="flex max-w-2xl flex-col gap-6">
          <h1 class="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Solid 2 components for dense, desktop-first apps
          </h1>
          <p class="text-lg text-pretty text-muted-foreground">
            {components} components you copy into your app and own: calm, accessible and built on
            Solid 2's signals.
          </p>
          <div class="flex flex-wrap items-center gap-3">
            <a
              href="/docs"
              class="flex h-9 items-center rounded-full bg-foreground px-4 text-ui-lg font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline"
            >
              Read the docs
            </a>
            <a
              href="/docs/button"
              class="flex h-9 items-center rounded-full bg-secondary px-4 text-ui-lg font-medium outline-none hover:bg-fill-active focus-key:focus-underline"
            >
              Browse components
            </a>
          </div>
          <div class="max-w-xl">
            <PmCommand command="pnpm dlx shadcn@latest add https://ashlarui.com/r/theme.json" />
          </div>
        </section>
        <section class="grid gap-3 sm:grid-cols-2">
          <For each={PRINCIPLES}>
            {(p) => (
              <div class="flex flex-col gap-1.5 rounded-2xl bg-shell p-5">
                <h2 class="text-ui-lg font-semibold">{p.title}</h2>
                <p class="text-ui text-muted-foreground">{p.body}</p>
              </div>
            )}
          </For>
        </section>
      </main>
    </div>
  );
}
