// The docs app shell and article frame. Use it as the layout route of the docs
// folder (`src/routes/docs.tsx`: `export { DocsLayout as default } from "quartzdocs"`).
// The page's title comes from the site index and its description and outline
// from its own meta module (site.ts pageMeta), so .mdx pages hold only their body. After AshlarUI's docs site (layouts/Docs.astro,
// layouts/Guide.astro, components/astro/Pager.astro).

import { Meta, Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { createMemo, Show, type ParentProps } from "solid-js";
import { i18n, useLocale } from "ashlarjs/i18n";
import { DocsLabelsContext, useDocsLabels, useHref, type DocsLabels } from "../locale.ts";
import { config, neighbours, pageAt, pageMeta } from "../site.ts";
import type { DocsPage, PageMeta } from "../types.ts";
import { BreadcrumbTrail } from "../ui/components/breadcrumb.tsx";
import { FloatingOutline } from "../ui/components/floating-outline.tsx";
import {
  LocaleProvider,
  useLabels,
  type UiMessagesInput,
} from "../ui/components/locale-provider.tsx";
import { Outline, type OutlineItem } from "../ui/components/outline.tsx";
import { ArrowLeftIcon, ArrowRightIcon } from "../ui/icons/index.tsx";
import { CopyPage } from "./copy-page.tsx";
import { SiteHeader } from "./header.tsx";
import { Sidebar } from "./sidebar.tsx";

function outlineItems(meta: PageMeta): OutlineItem[] {
  return meta.toc.map((h) => ({
    id: h.id,
    title: h.text,
    depth: h.depth as OutlineItem["depth"],
  }));
}

const arrow =
  "grid size-8 place-items-center rounded-lg text-muted-foreground outline-none transition-colors duration-instant hover:bg-secondary hover:text-foreground focus-key:bg-focus-highlight aria-disabled:pointer-events-none aria-disabled:opacity-40";
const card =
  "group flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl px-4 py-3 bg-shell outline-none hover:bg-fill-active focus-key:bg-focus-highlight";

function Pager(props: { prev?: DocsPage; next?: DocsPage }) {
  const href = useHref();
  const labels = useDocsLabels();
  const ui = useLabels("pagination");
  return (
    <Show when={props.prev || props.next}>
      <nav aria-label={ui().pagination} class="flex flex-col gap-3 pt-6 sm:flex-row">
        <Show when={props.prev} fallback={<span class="hidden flex-1 sm:block" />}>
          {(prev) => (
            <a href={href(prev().url)} data-focus="self" class={card}>
              <span class="text-ui-sm text-muted-foreground">← {labels().previous}</span>
              <span class="truncate text-ui-lg font-medium">{prev().title}</span>
              <span class="text-ui-sm text-muted-foreground">{labels().group(prev().group)}</span>
            </a>
          )}
        </Show>
        <Show when={props.next} fallback={<span class="hidden flex-1 sm:block" />}>
          {(next) => (
            <a href={href(next().url)} data-focus="self" class={`${card} items-end text-end`}>
              <span class="text-ui-sm text-muted-foreground">{labels().next} →</span>
              <span class="truncate text-ui-lg font-medium">{next().title}</span>
              <span class="text-ui-sm text-muted-foreground">{labels().group(next().group)}</span>
            </a>
          )}
        </Show>
      </nav>
    </Show>
  );
}

const corner =
  "pointer-events-none absolute -top-[3.5px] hidden size-[7px] border border-border-strong bg-background lg:block";

export type DocsShellProps = {
  /**
   * Replaces what the sidebar column holds (from md up; the mobile drawer keeps DocsNav). Build it
   * from `sidebarGroups()`; `GROUP_ICONS` has the group icons.
   */
  sidebar?: JSX.Element;
  /**
   * The words around the docs (outline title, pager, sidebar group names), for a site in
   * several languages. Give the current locale's; anything left out stays English.
   */
  labels?: Partial<DocsLabels>;
  /**
   * BCP 47 tag for the AshlarUI components inside (dates, numbers, reading direction). Defaults
   * to the URL's locale when `ashlar({ i18n })` is set; otherwise inherits an outer provider.
   */
  locale?: string;
  /**
   * Built-in words of the AshlarUI components inside, such as AshlarUI's `ja` or `zhHant`
   * locale files, or only the keys to change. Merged over an outer LocaleProvider's.
   */
  messages?: UiMessagesInput;
};

/**
 * Header and sidebar around any docs content, with no article frame. With
 * `layout: "centered"` they sit in one centred frame (--docs-frame wide) with
 * hairline rails and corner marks.
 */
export function DocsShell(props: ParentProps & DocsShellProps) {
  const centered = config.layout === "centered";
  const urlLocale = useLocale();
  const locale = () => props.locale ?? (i18n ? urlLocale() : undefined);
  return (
    <LocaleProvider locale={locale()} messages={props.messages}>
      <DocsLabelsContext value={() => props.labels}>
        <div data-docs-layout={config.layout} class="min-h-svh bg-background">
          <SiteHeader />
          <div
            class={
              centered
                ? "relative mx-auto flex min-h-[calc(100svh-3.5rem)] w-full max-w-(--docs-frame) lg:border-x lg:border-border"
                : "flex"
            }
          >
            <Show when={centered}>
              <span aria-hidden="true" class={`${corner} -start-[4px]`} />
              <span aria-hidden="true" class={`${corner} -end-[4px]`} />
            </Show>
            <Sidebar>{props.sidebar}</Sidebar>
            <main data-docs-main class="min-w-0 flex-1 bg-background">
              {props.children}
            </main>
          </div>
        </div>
      </DocsLabelsContext>
    </LocaleProvider>
  );
}

export function DocsLayout(props: ParentProps & DocsShellProps) {
  return (
    <DocsShell
      sidebar={props.sidebar}
      labels={props.labels}
      locale={props.locale}
      messages={props.messages}
    >
      <DocsArticle>{props.children}</DocsArticle>
    </DocsShell>
  );
}

/** The article frame: title, breadcrumbs, outline and pager around the page. */
function DocsArticle(props: ParentProps) {
  const location = useLocation();
  const href = useHref();
  const labels = useDocsLabels();
  const page = createMemo(() => pageAt(location.pathname));
  const meta = createMemo(() => pageMeta(location.pathname));
  const nav = createMemo(() => neighbours(location.pathname));
  const items = createMemo(() => outlineItems(meta()));
  // The group crumb keeps its object while the group stays the same, so moving
  // between pages of one group replaces only the title crumb (the trail keys
  // crumbs by object, and a new crumb plays its enter transition).
  const group = createMemo(() => page()?.group ?? "");
  const groupCrumb = createMemo(() => ({ label: labels().group(group()) }));
  const crumbs = createMemo(() => [groupCrumb(), { label: page()?.title ?? "" }]);
  const origin = () => config.siteUrl ?? "";
  const fullTitle = () => (page()?.title ? `${page()!.title} · ${config.title}` : config.title);

  return (
    <>
      <Title>{fullTitle()}</Title>
      <Show when={meta().description || config.description}>
        {(d) => <Meta name="description" content={d()} />}
      </Show>
      <Show when={items().length > 1}>
        <FloatingOutline
          items={items()}
          title={labels().onThisPage}
          offset={6}
          class="z-20 max-md:hidden xl:hidden"
        />
      </Show>
      {/* The page fills the space between the sidebar and the outline, in both layouts. */}
      <div class="grid w-full grid-cols-1 gap-12 px-5 pt-3 pb-8 sm:px-8 md:ps-2 md:max-xl:pe-12 lg:ps-4 lg:pb-12 xl:grid-cols-[minmax(0,1fr)_14rem] xl:gap-16 xl:pe-6">
        <article class="flex w-full min-w-0 flex-col gap-10">
          <Show when={page()}>
            {(p) => (
              <header data-docs-intro class="relative flex flex-col gap-3">
                <div class="flex items-center justify-between gap-4">
                  <BreadcrumbTrail
                    size="sm"
                    class="-ms-1.5"
                    aria-label={labels().breadcrumb}
                    items={crumbs()}
                  />
                  <div class="flex shrink-0 items-center gap-1 max-sm:hidden">
                    <CopyPage
                      markdownUrl={`${p().url}.md`}
                      pageUrl={`${origin()}${href(p().url)}`}
                    />
                    <a
                      href={nav().prev ? href(nav().prev!.url) : "#"}
                      aria-disabled={nav().prev ? undefined : "true"}
                      aria-label={
                        nav().prev
                          ? `${labels().previous}: ${nav().prev!.title}`
                          : labels().previous
                      }
                      class={arrow}
                    >
                      <ArrowLeftIcon class="size-4" />
                    </a>
                    <a
                      href={nav().next ? href(nav().next!.url) : "#"}
                      aria-disabled={nav().next ? undefined : "true"}
                      aria-label={
                        nav().next ? `${labels().next}: ${nav().next!.title}` : labels().next
                      }
                      class={arrow}
                    >
                      <ArrowRightIcon class="size-4" />
                    </a>
                  </div>
                </div>
                <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">{p().title}</h1>
                <Show when={meta().description}>
                  <p class="max-w-2xl text-lg text-muted-foreground">{meta().description}</p>
                </Show>
              </header>
            )}
          </Show>
          <div class="typeset [&_table]:text-ui">{props.children}</div>
          <Pager prev={nav().prev} next={nav().next} />
        </article>
        <aside class="hidden xl:block">
          <div class="sticky top-20">
            <Show when={items().length > 1}>
              <Outline items={items()} title={labels().onThisPage} class="text-ui" />
            </Show>
          </div>
        </aside>
      </div>
    </>
  );
}
