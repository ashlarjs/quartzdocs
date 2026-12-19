// The ⌘K dialog over pages and their sections. Loaded the first time search
// opens, with the search index (virtual:quartzdocs/search), so neither ships
// with the page.

import { useNavigate } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import ENTRIES from "virtual:quartzdocs/search";
import { useDocsLabels, useHref } from "../locale.ts";
import type { SearchEntry as Entry } from "../types.ts";
import {
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/components/command.tsx";
import { Kbd } from "../ui/components/kbd.tsx";
import { FileTextIcon } from "../ui/icons/index.tsx";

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

const FIRST_ROWS = 24;

// Command's palette size: a large field the list scrolls up under, roomy rows with an icon tile and
// their kind on the right, a fixed height (typing never resizes it), and a footer of keys.

export default function SearchDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const href = useHref();
  const labels = useDocsLabels();
  const [query, setQuery] = createSignal("");
  // Rendering every page in the opening frame blocks the thread for ~220ms and swallows the
  // animation. Open with the first rows, then fill in the rest once the panel has landed.
  const [limit, setLimit] = createSignal(FIRST_ROWS);
  // A fresh query each time the dialog opens.
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return;
      setQuery("");
      setLimit(FIRST_ROWS);
      const timer = setTimeout(() => setLimit(Infinity), 400);
      return () => clearTimeout(timer);
    },
  );

  // Our own ranking (titles first, then descriptions), so Command doesn't filter.
  const results = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return ENTRIES.filter((e) => e.kind === "page").slice(0, limit());
    return ENTRIES.map((e) => ({ e, s: score(e, q) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 30)
      .map((r) => r.e);
  });
  const groups = createMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const entry of results()) {
      const g = query().trim() && entry.kind === "heading" ? labels().sections : entry.group;
      map.set(g, [...(map.get(g) ?? []), entry]);
    }
    return [...map.entries()];
  });

  return (
    <CommandDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={labels().searchDocs}
      size="palette"
      commandProps={{
        get search() {
          return query();
        },
        onSearchChange: setQuery,
        shouldFilter: false,
        loop: true,
      }}
    >
      <CommandInput placeholder={labels().searchPlaceholder} />
      <CommandList>
        <CommandEmpty>{labels().searchEmpty(query())}</CommandEmpty>
        {/* Keyed by group name, and rows by entry: a keystroke adds and drops rows instead of
            rebuilding every group, which made typing cost ~50–100ms a key in dev. */}
        <For each={groups()} keyed={(g) => g[0]}>
          {(group) => (
            <CommandGroup heading={group()[0]}>
              <For each={group()[1]}>
                {(entry) => (
                  <CommandItem
                    value={entry.href}
                    onSelect={() => {
                      props.onOpenChange(false);
                      navigate(href(entry.href));
                    }}
                  >
                    <span
                      aria-hidden="true"
                      class="grid size-5.5 shrink-0 place-items-center rounded-md bg-foreground/[0.07] text-muted-foreground"
                    >
                      {entry.kind === "heading" ? (
                        <span class="text-ui-sm font-medium">#</span>
                      ) : (
                        <FileTextIcon class="size-3.5" />
                      )}
                    </span>
                    <span class="truncate font-medium">{entry.title}</span>
                    <Show when={entry.parent}>
                      <span class="truncate text-muted-foreground">{entry.parent}</span>
                    </Show>
                    <span class="ms-auto shrink-0 ps-4 text-ui-sm text-muted-foreground">
                      {entry.kind === "heading" ? labels().section : labels().page}
                    </span>
                  </CommandItem>
                )}
              </For>
            </CommandGroup>
          )}
        </For>
      </CommandList>
      <CommandFooter aria-hidden="true">
        <span>
          <Kbd keys="up" />
          <Kbd keys="down" />
          {labels().searchNavigate}
        </span>
        <span>
          <Kbd keys="enter" />
          {labels().searchOpen}
        </span>
        <span>
          <Kbd keys="esc" />
          {labels().searchClose}
        </span>
      </CommandFooter>
    </CommandDialog>
  );
}
