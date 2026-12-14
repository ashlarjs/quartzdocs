// The ⌘K dialog over pages and their sections. Loaded the first time search
// opens, with the search index (virtual:quartzdocs/search), so neither ships
// with the page.

import { useNavigate } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import ENTRIES from "virtual:quartzdocs/search";
import type { SearchEntry as Entry } from "../types.ts";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/components/command.tsx";
import { Kbd } from "../ui/components/kbd.tsx";
import { BookIcon } from "../ui/icons/index.tsx";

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

export default function SearchDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = createSignal("");
  // A fresh query each time the dialog opens.
  createEffect(
    () => props.open,
    (open) => {
      if (open) setQuery("");
    },
  );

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

  return (
    <CommandDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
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
                      props.onOpenChange(false);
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
                      <span class="truncate text-ui-sm text-muted-foreground">{entry.parent}</span>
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
  );
}
