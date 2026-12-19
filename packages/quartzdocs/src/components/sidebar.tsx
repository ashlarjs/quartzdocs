// Docs navigation: a filter, then one collapsible group per section with its icon
// and page count; the current page is marked on the group's rail. Built from free
// AshlarUI parts in the style of AshlarUI's docs sidebar.

import { useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, For, Show } from "solid-js";
import { docsPath, useDocsLabels, useHref } from "../locale.ts";
import { sidebarGroups, type SidebarGroup } from "../site.ts";
import type { GroupIcon } from "../types.ts";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "../ui/components/collapsible.tsx";
import { ChevronDownIcon, FolderIcon, SearchIcon } from "../ui/icons/index.tsx";
import { cn } from "../ui/lib/utils.ts";
import { GROUP_ICONS } from "./icons.tsx";

const GROUPS = sidebarGroups();
const normalize = (p: string) => p.replace(/(.)\/+$/, "$1");

function Group(props: {
  group: SidebarGroup;
  current: string;
  query: string;
  onNavigate?: () => void;
}) {
  const Icon = GROUP_ICONS[props.group.icon as GroupIcon] ?? FolderIcon;
  const href = useHref();
  const labels = useDocsLabels();
  const title = () => labels().group(props.group.title);
  const visible = createMemo(() => {
    const q = props.query.trim().toLowerCase();
    if (!q || title().toLowerCase().includes(q)) return props.group.pages;
    return props.group.pages.filter((p) => p.title.toLowerCase().includes(q));
  });
  const [open, setOpen] = createSignal(true);
  return (
    <Show when={visible().length > 0}>
      <Collapsible open={open() || !!props.query} onOpenChange={setOpen} class="flex flex-col">
        <CollapsibleTrigger
          chevron={false}
          data-focus="fill"
          class="group/trigger flex w-full gap-2.5 px-2 font-semibold hover:bg-secondary focus-key:bg-focus-highlight data-expanded:bg-transparent data-expanded:hover:bg-secondary"
        >
          <Icon class="size-4 shrink-0 text-muted-foreground" />
          <span class="truncate">{title()}</span>
          <span class="rounded-full bg-secondary px-1.5 text-[11px] leading-4.5 font-medium tabular-nums text-muted-foreground">
            {props.group.pages.length}
          </span>
          <ChevronDownIcon class="ms-auto size-3.5! shrink-0 -rotate-90 text-muted-foreground transition-transform duration-quick group-data-expanded/trigger:rotate-0 motion-reduce:transition-none" />
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <ul class="relative ms-4 mt-1 mb-2 flex flex-col border-s border-border ps-3">
            <For each={visible()}>
              {(page) => {
                const here = () => props.current === page.url;
                return (
                  <li class="relative">
                    <span
                      aria-hidden="true"
                      class={cn(
                        "absolute -start-3.25 top-1.5 bottom-1.5 w-0.5 rounded-full bg-foreground transition-opacity duration-quick",
                        here() ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <a
                      href={href(page.url)}
                      aria-current={here() ? "page" : undefined}
                      onClick={() => props.onNavigate?.()}
                      class="flex h-8 items-center rounded-lg px-2 text-ui text-muted-foreground outline-none transition-colors duration-instant hover:text-foreground focus-key:text-foreground focus-key:focus-underline aria-[current=page]:font-medium aria-[current=page]:text-foreground"
                    >
                      <span class="truncate">{page.title}</span>
                    </a>
                  </li>
                );
              }}
            </For>
          </ul>
        </CollapsiblePanel>
      </Collapsible>
    </Show>
  );
}

/** The navigation list; also used inside the mobile drawer. */
export function DocsNav(props: { onNavigate?: () => void; class?: string }) {
  const location = useLocation();
  const labels = useDocsLabels();
  const [query, setQuery] = createSignal("");
  const current = () => normalize(docsPath(location.pathname));
  const empty = () =>
    !!query().trim() &&
    !GROUPS.some(
      (g) =>
        labels().group(g.title).toLowerCase().includes(query().trim().toLowerCase()) ||
        g.pages.some((p) => p.title.toLowerCase().includes(query().trim().toLowerCase())),
    );
  return (
    <div class={cn("flex min-h-0 flex-1 flex-col", props.class)}>
      <label class="mx-3 mt-1 flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-ui text-muted-foreground hover:bg-secondary focus-key-within:bg-focus-highlight focus-key-within:text-foreground">
        <SearchIcon class="size-4 shrink-0" />
        <input
          type="search"
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
          placeholder={labels().filterNavigation}
          aria-label={labels().filterNavigation}
          class="h-full min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      <Show when={empty()}>
        <p role="status" class="px-6 pt-5 text-ui text-muted-foreground">
          {labels().noPagesMatch}
        </p>
      </Show>
      <nav
        aria-label={labels().docsNavigation}
        class="scroll-fade-y mt-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pt-2 pb-6 [scrollbar-width:none]"
      >
        <For each={GROUPS}>
          {(group) => (
            <Group
              group={group}
              current={current()}
              query={query()}
              onNavigate={props.onNavigate}
            />
          )}
        </For>
      </nav>
    </div>
  );
}

/**
 * Runs as the page is parsed, right after the sidebar: scrolls its list so the current page is in
 * view before the first paint, instead of the list loading at the top and jumping once the app
 * starts. Centres the link, or shows its group from the heading when that is close enough.
 */
const revealCurrentScript = `(function(){
  var aside = document.currentScript && document.currentScript.previousElementSibling;
  var link = aside && aside.querySelector('[aria-current="page"]');
  if (!link) return;
  var view = link.parentElement;
  while (view && view !== aside) {
    var o = getComputedStyle(view).overflowY;
    if ((o === "auto" || o === "scroll") && view.scrollHeight > view.clientHeight) break;
    view = view.parentElement;
  }
  if (!view || view === aside) return;
  var box = view.getBoundingClientRect(), row = link.getBoundingClientRect();
  if (row.top >= box.top + 4 && row.bottom <= box.bottom - 4) return;
  var center = view.scrollTop + row.top - box.top - (box.height - row.height) / 2;
  var group = link.closest("details, [data-slot='collapsible']");
  var start = group ? view.scrollTop + group.getBoundingClientRect().top - box.top - 8 : center;
  view.scrollTop = Math.abs(start - center) < 36 ? start : center;
})()`;

/** The docs sidebar column: sticky under the header from md up. Holds DocsNav unless given children. */
export function Sidebar(props: { children?: JSX.Element }) {
  return (
    <>
      <aside
        data-docs-sidebar
        class="sticky top-14 hidden h-[calc(100svh-3.5rem)] w-60 shrink-0 flex-col md:flex lg:w-66"
      >
        {props.children ?? <DocsNav />}
      </aside>
      <script innerHTML={revealCurrentScript} />
    </>
  );
}
