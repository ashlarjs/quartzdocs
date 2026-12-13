// Header search button and the ⌘K dialog over pages and their sections.
// Ported from AshlarUI's docs site (apps/docs/components/site/search.tsx).

import { useNavigate } from "@solidjs/router";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/components/command.tsx";
import { Kbd } from "../ui/components/kbd.tsx";
import { SearchButton } from "../ui/components/search-button.tsx";
import { BookIcon } from "../ui/icons/index.tsx";
import { pages } from "../site.ts";

type Entry = {
  group: string;
  title: string;
  href: string;
  description?: string;
  kind: "page" | "heading";
  /** For a heading: the page it belongs to. */
  parent?: string;
};

const ENTRIES: Entry[] = pages.flatMap((p) => [
  {
    group: p.group,
    title: p.title,
    href: p.url,
    description: p.description,
    kind: "page" as const,
  },
  ...p.toc
    .filter((h) => h.depth <= 3)
    .map((h) => ({
      group: p.group,
      title: h.text,
      href: `${p.url}#${h.id}`,
      kind: "heading" as const,
      parent: p.title,
    })),
]);

function score(e: Entry, q: string): number {
  const t = e.title.toLowerCase();
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;
  if (`${e.description ?? ""} ${e.parent ?? ""}`.toLowerCase().includes(q)) return 30;
  // Fuzzy: every character in order.
  let i = 0;
  for (const c of t) if (c === q[i]) i++;
  return i === q.length ? 10 : 0;
}

export function Search() {
  const navigate = useNavigate();
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");

  // Our own ranking (titles first, then descriptions), so Command doesn't filter.
  const results = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return ENTRIES.filter((e) => e.kind === "page");
    return ENTRIES.map((e) => ({ e, s: score(e, q) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 30)
      .map((r) => r.e);
  });
  const groups = createMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const entry of results()) {
      const g = query().trim() && entry.kind === "heading" ? "Sections" : entry.group;
      map.set(g, [...(map.get(g) ?? []), entry]);
    }
    return [...map.entries()];
  });

  const show = (next: boolean) => {
    if (next) setQuery("");
    setOpen(next);
  };

  onSettled(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show(!open());
      } else if (
        e.key === "/" &&
        !open() &&
        !(e.target as HTMLElement).closest("input, textarea, [contenteditable]")
      ) {
        e.preventDefault();
        show(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <SearchButton
        label="Search docs"
        onClick={() => show(true)}
        class="[&]:shadow-none max-xl:justify-center max-xl:bg-transparent max-xl:p-0 max-xl:hover:bg-secondary max-xl:[&>span]:hidden xl:w-60 xl:bg-shell"
      />
      <CommandDialog
        open={open()}
        onOpenChange={show}
        title="Search docs"
        class="max-w-xl"
        commandProps={{
          get search() {
            return query();
          },
          onSearchChange: setQuery,
          shouldFilter: false,
          loop: true,
        }}
      >
        <CommandInput placeholder="Search pages and sections…" class="text-ui-lg" />
        <CommandList class="max-h-[min(60vh,28rem)]">
          <CommandEmpty>No results for “{query()}”</CommandEmpty>
          <For each={groups()}>
            {([group, items]) => (
              <CommandGroup heading={group}>
                <For each={items}>
                  {(entry) => (
                    <CommandItem
                      value={entry.href}
                      onSelect={() => {
                        show(false);
                        navigate(entry.href);
                      }}
                    >
                      {entry.kind === "heading" ? (
                        <span
                          aria-hidden="true"
                          class="w-4 shrink-0 text-center text-muted-foreground"
                        >
                          #
                        </span>
                      ) : (
                        <BookIcon />
                      )}
                      <span class="truncate">{entry.title}</span>
                      <Show when={entry.parent}>
                        <span class="truncate text-ui-sm text-muted-foreground">
                          {entry.parent}
                        </span>
                      </Show>
                    </CommandItem>
                  )}
                </For>
              </CommandGroup>
            )}
          </For>
        </CommandList>
        <div
          aria-hidden="true"
          class="flex h-9 items-center gap-4 border-t border-border px-3 text-ui-xs text-muted-foreground"
        >
          <span class="flex items-center gap-1.5">
            <Kbd keys="up" />
            <Kbd keys="down" />
            Navigate
          </span>
          <span class="flex items-center gap-1.5">
            <Kbd keys="enter" />
            Open
          </span>
          <span class="flex items-center gap-1.5">
            <Kbd keys="esc" />
            Close
          </span>
        </div>
      </CommandDialog>
    </>
  );
}
