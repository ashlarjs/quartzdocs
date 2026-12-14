import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import { SiteHeader } from "quartzdocs";

export const route = defineFileRoute("/", { info: ssg() });

export default function Home() {
  return (
    <div class="min-h-svh bg-background">
      <Title>__APP_TITLE__</Title>
      <Meta name="description" content="Documentation for __APP_TITLE__." />
      <SiteHeader />
      <main class="mx-auto flex max-w-4xl flex-col gap-12 px-6 pt-20 pb-24">
        <section class="flex max-w-2xl flex-col gap-5">
          <h1 class="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            __APP_TITLE__
          </h1>
          <p class="text-lg text-pretty text-muted-foreground">
            Documentation built with Quartzdocs on AshlarJS and Solid 2. Edit{" "}
            <code class="rounded bg-surface px-1.5 py-0.5 text-sm">src/routes/docs/index.mdx</code>{" "}
            to start writing.
          </p>
          <div class="flex flex-wrap items-center gap-3">
            <a
              href="/docs"
              class="flex h-9 items-center rounded-full bg-foreground px-4 text-ui-lg font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline"
            >
              Read the docs
            </a>
            <a
              href="/docs/using-with-ai"
              class="flex h-9 items-center rounded-full bg-secondary px-4 text-ui-lg font-medium outline-none hover:bg-fill-active focus-key:focus-underline"
            >
              Using with AI · llms.txt
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
