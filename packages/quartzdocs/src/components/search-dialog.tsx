// The ⌘K dialog over pages and their sections. Loaded the first time search
// opens, with the search index (virtual:quartzdocs/search), so neither ships
// with the page.

import { useNavigate } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import ENTRIES from "virtual:quartzdocs/search";
import { useHref } from "../locale.ts";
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

// Raycast-style palette: it floats over the page undimmed, a large frosted sheet of fixed height
// (typing never resizes it), a big borderless field, roomy rows with an icon tile and their kind on
// the right, and a footer of keys with no rule: the list fades out under it. No glass buttons.
// The field is fixed and transparent: the list starts below it and scrolls up through it, fading out.
// No backdrop blur on the field: inside the panel's own backdrop-filter it can't see the page behind,
// so it only blurs the panel's dark fill and draws a darker band with a hard edge.
const panel =
  "top-[12vh] max-w-3xl rounded-3xl bg-popover/88 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_16px_36px_-10px_rgb(0_0_0/0.2),0_40px_90px_-30px_rgb(0_0_0/0.3)] backdrop-blur-2xl backdrop-saturate-[1.8] dark:bg-popover/86 dark:[background-image:linear-gradient(to_bottom,rgb(255_255_255/0.035),transparent_45%)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_1px_0_rgb(255_255_255/0.08)_inset,0_16px_36px_-8px_rgb(0_0_0/0.6),0_40px_90px_-24px_rgb(0_0_0/0.75)]";
const sheet =
  "relative h-[min(31rem,72vh)] frame-3xl border-0 bg-transparent [&_[data-slot=command-input-wrapper]]:absolute [&_[data-slot=command-input-wrapper]]:inset-x-0 [&_[data-slot=command-input-wrapper]]:top-0 [&_[data-slot=command-input-wrapper]]:z-20 [&_[data-slot=command-input-wrapper]]:h-16 [&_[data-slot=command-input-wrapper]]:gap-3.5 [&_[data-slot=command-input-wrapper]]:border-0 [&_[data-slot=command-input-wrapper]]:bg-transparent [&_[data-slot=command-input-wrapper]]:px-6 [&_[data-slot=command-input-wrapper]>svg]:size-5";

export default function SearchDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const href = useHref();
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
      class={panel}
      overlayClass="bg-transparent"
      commandProps={{
        class: sheet,
        get search() {
          return query();
        },
        onSearchChange: setQuery,
        shouldFilter: false,
        loop: true,
      }}
    >
      <CommandInput
        placeholder="Search pages and sections…"
        class="text-[20px] placeholder:text-muted-foreground/60"
      />
      <CommandList class="frame-p-2 max-h-none min-h-0 flex-1 pt-16 pb-6 scroll-pt-16 [mask-image:linear-gradient(to_bottom,transparent,rgb(0_0_0/0.35)_2.75rem,black_4.5rem,black_calc(100%-2.5rem),transparent)]">
        <CommandEmpty>No results for “{query()}”</CommandEmpty>
        {/* Keyed by group name, and rows by entry: a keystroke adds and drops rows instead of
            rebuilding every group, which made typing cost ~50–100ms a key in dev. */}
        <For each={groups()} keyed={(g) => g[0]}>
          {(group) => (
            <CommandGroup
              heading={group()[0]}
              class="[&>[data-slot=command-group-heading]]:px-3 [&>[data-slot=command-group-heading]]:pt-3 [&>[data-slot=command-group-heading]]:pb-1.5 [&>[data-slot=command-group-heading]]:font-medium"
            >
              <For each={group()[1]}>
                {(entry) => (
                  <CommandItem
                    class="min-h-11 gap-3 px-3 text-[15px]"
                    value={entry.href}
                    onSelect={() => {
                      props.onOpenChange(false);
                      navigate(href(entry.href));
                    }}
                  >
                    <span
                      aria-hidden="true"
                      class="grid size-7 shrink-0 place-items-center rounded-lg bg-foreground/[0.07] text-muted-foreground"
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
                      {entry.kind === "heading" ? "Section" : "Page"}
                    </span>
                  </CommandItem>
                )}
              </For>
            </CommandGroup>
          )}
        </For>
      </CommandList>
      <div
        aria-hidden="true"
        class="flex h-12 shrink-0 items-center justify-end gap-5 px-6 text-ui-sm text-muted-foreground"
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
