import { Meta, Title } from "@solidjs/meta";
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";
import {
  applyPalette,
  config,
  currentPalette,
  palettes,
  PmCommand,
  SiteHeader,
  type PaletteId,
} from "quartzdocs";
import { createMemo, createSignal, For, onSettled } from "solid-js";
import { PaletteCard } from "../components/palette-card";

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
  // The site's palette until the page knows the reader's own pick.
  const [current, setCurrent] = createSignal<PaletteId>(config.palette);
  onSettled(() => {
    setCurrent(currentPalette());
  });
  const shown = createMemo(() => palettes.find((p) => p.id === current()) ?? palettes[0]!);
  const pick = (id: PaletteId) => {
    applyPalette(id);
    setCurrent(id);
  };

  return (
    <div class="min-h-svh bg-background">
      <Title>Quartzdocs · Documentation sites on AshlarJS</Title>
      <Meta name="description" content="Documentation sites on AshlarJS, with AshlarUI." />
      <SiteHeader />
      <main class="mx-auto flex max-w-6xl flex-col gap-28 px-5 pt-14 pb-24 sm:px-8 lg:pt-20">
        <section class="grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div class="flex flex-col gap-8">
            <span class={eyebrow}>Quartzdocs · Documentation sites</span>
            <h1 class="font-serif text-6xl leading-[0.95] font-normal tracking-[-0.025em] text-balance sm:text-7xl lg:text-8xl">
              Documentation,
              <br />
              <em class="italic">quietly composed.</em>
            </h1>
            <p class="max-w-xl text-lg text-pretty text-muted-foreground">
              Quartzdocs turns a folder of MDX files into a docs site: navigation, search, an
              outline on every page, and Markdown copies for agents. It is a Solid 2 app on
              AshlarJS, dressed in AshlarUI, so a page can hold any live component.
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
          </div>
          <div class="mx-auto w-full max-w-md lg:max-w-none">
            <PaletteCard palette={shown()} index={palettes.indexOf(shown())} size="hero" />
          </div>
        </section>

        <section class="flex flex-col gap-10">
          <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
            <div class="flex flex-col gap-5">
              <span class={eyebrow}>Built into AshlarUI · Ten palettes and the original</span>
              <h2 class="font-serif text-5xl leading-[0.95] font-normal tracking-[-0.02em] sm:text-6xl">
                Four stops,
                <br />
                <em class="italic">one whole theme.</em>
              </h2>
            </div>
            <div class="flex flex-col gap-3 text-pretty text-muted-foreground">
              <p>
                Each palette grows from four colours into every surface, line and label, in light
                and dark, and its text still meets contrast. Pick one: the whole site changes, docs
                included, and keeps your choice.
              </p>
              <p>
                They ship in AshlarUI's tokens: put{" "}
                <code class="font-mono text-ui text-foreground">data-palette</code> on any app, or
                set <code class="font-mono text-ui text-foreground">palette</code> in the Quartzdocs
                config. The theme menu in the header switches them too.
              </p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <For each={palettes}>
              {(palette, i) => (
                <button
                  type="button"
                  aria-pressed={current() === palette.id ? "true" : "false"}
                  aria-label={`Use ${palette.name}`}
                  onClick={() => pick(palette.id)}
                  data-focus="self"
                  class={[
                    palette.id === "original" && "col-span-2",
                    "group rounded-[1.5rem] p-1 text-start outline-none ring-1 ring-transparent transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 focus-key:ring-foreground aria-pressed:ring-foreground/70 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                  ]}
                >
                  <PaletteCard palette={palette} index={i()} wide={palette.id === "original"} />
                </button>
              )}
            </For>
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
