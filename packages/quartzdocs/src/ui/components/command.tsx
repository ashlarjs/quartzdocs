// Namespace import: `Dialog.Content` on the merged root is replaced by AlertDialogContent once
// @kobalte/core/alert-dialog loads (it Object.assigns onto the same function), the named exports are not.
import * as KDialog from "@kobalte/core/dialog";
import type { JSX } from "@solidjs/web";
import { Show, createContext, createEffect, createSignal, createUniqueId, omit, onSettled, untrack, useContext, type Accessor } from "solid-js";
import { SearchIcon } from "../icons";
import { createOverlayState } from "../lib/presence";
import { backdropMotion, createIndicatorMotion, paletteMotion } from "../lib/motion";
import { cn, composing } from "../lib/utils";
import { VirtualItems, mergeEntries, type VirtualSource } from "../lib/virtual-items";
import { useLabels } from "./locale-provider";

/*
 * A searchable list of actions: inline (a picker inside a popover or a panel) or in a dialog
 * (⌘K). Typing filters the items, ↑/↓ move, Enter runs the highlighted one.
 *
 * shortcut: hand-rolled combobox keyboard handling, because the primitive layer has no always-open
 * filtered list; move to a primitive if one lands.
 */

/** Default ranking: prefix 3, substring 2, letters in order 1, no match 0. */
export function defaultFilter(value: string, search: string, keywords: string[] = []) {
  const q = search.trim().toLowerCase();
  if (!q) return 1;
  let best = 0;
  for (const raw of [value, ...keywords]) {
    const t = raw.toLowerCase();
    if (t.startsWith(q)) return 3;
    if (t.includes(q)) best = Math.max(best, 2);
    else {
      let i = 0;
      for (const ch of t) if (ch === q[i]) i++;
      if (i === q.length) best = Math.max(best, 1);
    }
  }
  return best;
}

type CommandContextValue = {
  search: Accessor<string>;
  setSearch: (s: string) => void;
  active: Accessor<string | null>;
  setActive: (v: string | null) => void;
  filter: (value: string, search: string, keywords?: string[]) => number;
  shouldFilter: () => boolean;
  count: Accessor<number>;
  listId: string;
  palette: Accessor<boolean>;
  /** A CommandVirtualItems block joins the keyboard order; returns the unregister. */
  registerSource: (source: VirtualSource) => () => void;
  /** Re-reads the items (a virtual block's values changed). */
  refresh: () => void;
};

const CommandContext = createContext<CommandContextValue>();

export function useCommand() {
  const ctx = useContext(CommandContext);
  if (!ctx) throw new Error("Command parts must be used inside <Command>");
  return ctx;
}

const itemSelector = "[data-slot=command-item]:not([data-disabled]):not([hidden])";
const valueOf = (el: Element) => el.getAttribute("data-value") ?? "";

export type CommandProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** Controlled search text. */
  search?: string;
  onSearchChange?: (search: string) => void;
  /** Ranking used to hide items; return 0 to hide. */
  filter?: (value: string, search: string, keywords?: string[]) => number;
  /** Set false when the items are already filtered (server search). */
  shouldFilter?: boolean;
  /** Wrap from the last item to the first with the arrow keys. */
  loop?: boolean;
  /**
   * `palette` is the roomy ⌘K sheet: a large borderless field the list scrolls up under, taller
   * rows, and a fixed height so typing never resizes it. Usually set on `CommandDialog`.
   */
  size?: "default" | "palette";
};

export function Command(props: CommandProps) {
  const rest = omit(props, "search", "onSearchChange", "filter", "shouldFilter", "loop", "size", "class", "onKeyDown");
  const [inner, setInner] = createSignal("");
  const search = () => props.search ?? inner();
  const setSearch = (s: string) => {
    if (props.search === undefined) setInner(s);
    props.onSearchChange?.(s);
  };
  const [active, setActive] = createSignal<string | null>(null);
  const [count, setCount] = createSignal(0);
  const listId = createUniqueId();
  let root!: HTMLDivElement;

  // Virtual blocks render only the rows in view, so they report their full order themselves.
  const sources = new Set<VirtualSource>();
  const items = () => mergeEntries(Array.from(root?.querySelectorAll<HTMLElement>(itemSelector) ?? []), valueOf, sources);

  // Keep the highlight on a visible item and count what is shown.
  const sync = () => {
    const list = items();
    setCount(list.length);
    if (!list.some((e) => e.value === active())) setActive(list[0] ? list[0].value : null);
  };
  onSettled(() => {
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "data-disabled", "data-value"] });
    return () => mo.disconnect();
  });

  // A new search starts at the top. A list that has just mounted is already there: scrolling it
  // then forces a whole-page layout mid-mount (~80ms in a palette), which eats the opening motion.
  let mounted = false;
  createEffect(search, () => {
    const scroll = mounted;
    mounted = true;
    queueMicrotask(() => {
      const first = items()[0];
      setActive(first ? first.value : null);
      if (scroll) root?.querySelector("[data-slot=command-list]")?.scrollTo({ top: 0 });
    });
  });

  const move = (step: number | "first" | "last") => {
    const list = items();
    if (!list.length) return;
    const at = list.findIndex((e) => e.value === active());
    let next = step === "first" ? 0 : step === "last" ? list.length - 1 : at + step;
    if (props.loop) next = (next + list.length) % list.length;
    next = Math.max(0, Math.min(list.length - 1, next));
    const entry = list[next];
    setActive(entry.value);
    if (entry.el) entry.el.scrollIntoView({ block: "nearest" });
    else sourceOf(entry.value)?.reveal(entry.value);
  };
  const sourceOf = (value: string) => [...sources].find((s) => s.values().includes(value));

  const ctx: CommandContextValue = {
    search,
    setSearch,
    active,
    setActive,
    filter: (...a) => (props.filter ?? defaultFilter)(...a),
    shouldFilter: () => props.shouldFilter !== false,
    count,
    listId,
    palette: () => props.size === "palette",
    registerSource: (source) => {
      sources.add(source);
      sync();
      return () => {
        sources.delete(source);
        sync();
      };
    },
    refresh: () => sync(),
  };

  return (
    <CommandContext value={ctx}>
      <div
        ref={root}
        data-slot="command"
        onKeyDown={(e) => {
          if (typeof props.onKeyDown === "function") (props.onKeyDown as (e: KeyboardEvent) => void)(e);
          // An IME's Enter confirms a character, and its arrows pick a candidate: not the list's.
          if (composing(e)) return;
          if (e.defaultPrevented || e.isComposing) return;
          if (e.key === "ArrowDown" || (e.ctrlKey && e.key === "n")) {
            e.preventDefault();
            move(1);
          } else if (e.key === "ArrowUp" || (e.ctrlKey && e.key === "p")) {
            e.preventDefault();
            move(-1);
          } else if (e.key === "Home" && e.target === e.currentTarget) {
            e.preventDefault();
            move("first");
          } else if (e.key === "End" && e.target === e.currentTarget) {
            e.preventDefault();
            move("last");
          } else if (e.key === "Enter") {
            const entry = items().find((x) => x.value === active());
            if (entry) {
              e.preventDefault();
              if (entry.el) entry.el.click();
              else sourceOf(entry.value)?.select(entry.value);
            }
          }
        }}
        data-size={props.size ?? "default"}
        class={cn(
          "flex w-full flex-col overflow-hidden border border-border",
          // The palette floats, so it takes the shared overlay surface; its field floats over the
          // list (absolute), so the sheet needs a fixed height. Inline, it is a plain panel.
          ctx.palette() ? "relative h-[min(24rem,70vh)] frame-overlay surface-overlay" : "frame-xl bg-popover text-popover-foreground",
          props.class,
        )}
        {...rest}
      />
    </CommandContext>
  );
}

export function CommandInput(props: Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "value">) {
  const cmd = useCommand();
  const rest = omit(props, "class", "onInput", "onCompositionEnd");
  return (
    <div
      data-slot="command-input-wrapper"
      class={cn(
        "flex shrink-0 items-center",
        // Palette: a borderless field over the top of the list, which scrolls up beneath it and fades.
        cmd.palette()
          ? "absolute inset-x-0 top-0 z-20 h-12 gap-3 px-5"
          : "h-10 gap-2 border-b border-border px-3 focus-key-within:border-focus",
      )}
    >
      <SearchIcon class={cn("shrink-0 text-muted-foreground", cmd.palette() ? "size-[18px]" : "size-4")} />
      <input
        data-slot="command-input"
        role="combobox"
        aria-expanded="true"
        aria-controls={cmd.listId}
        aria-autocomplete="list"
        aria-activedescendant={cmd.active() ? `${cmd.listId}-${encodeURIComponent(cmd.active()!)}` : undefined}
        autocomplete="off"
        spellcheck={false}
        value={cmd.search()}
        onInput={(e) => {
          if (typeof props.onInput === "function") (props.onInput as (e: InputEvent) => void)(e as unknown as InputEvent);
          // An IME (pinyin, zhuyin, kana) types letters it will replace. Search the committed text
          // only, and don't re-set the value mid-composition, which would cancel it.
          if (composing(e as unknown as InputEvent)) return;
          cmd.setSearch(e.currentTarget.value);
        }}
        onCompositionEnd={(e) => cmd.setSearch(e.currentTarget.value)}
        class={cn(
          "h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/72",
          cmd.palette() ? "text-base" : "text-ui",
          props.class,
        )}
        {...rest}
      />
    </div>
  );
}

export function CommandList(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const cmd = useCommand();
  const rest = omit(props, "class", "children");
  let list!: HTMLDivElement;
  let fill!: HTMLDivElement;
  // One fill behind the rows that springs to the highlighted item, like the docs sidebar's hover:
  // the pointer and the arrow keys move the same highlight, so it glides for both.
  const move = createIndicatorMotion();
  let search: string | undefined;
  createEffect(
    () => [cmd.active(), cmd.search(), cmd.count()] as const,
    ([active, next]) => {
      // Typing reflows the list; the highlight lands on the new first row rather than travelling.
      const glide = search === next;
      search = next;
      const id = requestAnimationFrame(() => {
        const row = active === null ? null : list.querySelector<HTMLElement>(`[data-slot=command-item][data-value="${CSS.escape(active)}"]:not([hidden])`);
        if (!row) return move(fill, null, false);
        // Layout offsets (the list is the rows' offset parent), not screen boxes: a palette measures
        // while it zooms in, and a screen box would carry that scale.
        move(fill, { x: row.offsetLeft, y: row.offsetTop, width: row.offsetWidth, height: row.offsetHeight }, glide);
      });
      return () => cancelAnimationFrame(id);
    },
  );
  return (
    <div
      ref={list}
      id={cmd.listId}
      role="listbox"
      data-slot="command-list"
      class={cn(
        "frame-inner relative overflow-y-auto overscroll-contain",
        // Palette: fills the sheet and starts under the field; rows fade out under it and the footer.
        cmd.palette()
          ? "frame-p-2 min-h-0 flex-1 pt-12 pb-3 scroll-pt-12 [mask-image:linear-gradient(to_bottom,transparent,rgb(0_0_0/0.35)_1.75rem,black_3.25rem,black_calc(100%-1.5rem),transparent)]"
          : "frame-p-1 max-h-80 scroll-py-1",
        props.class,
      )}
      {...rest}
    >
      <div ref={fill} aria-hidden="true" data-slot="command-highlight" class="pointer-events-none absolute top-0 left-0 rounded-inner bg-fill-hover opacity-0" />
      {props.children}
    </div>
  );
}

/** Shown only when no item matches. */
export function CommandEmpty(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const cmd = useCommand();
  const rest = omit(props, "class");
  return (
    <Show when={cmd.count() === 0}>
      <div data-slot="command-empty" role="presentation" class={cn("px-3 py-8 text-center text-ui text-muted-foreground", props.class)} {...rest} />
    </Show>
  );
}

/** Items under a heading; hidden while none of them match. */
export function CommandGroup(props: JSX.HTMLAttributes<HTMLDivElement> & { heading?: JSX.Element }) {
  const cmd = useCommand();
  const id = createUniqueId();
  const rest = omit(props, "class", "heading", "children");
  return (
    <div
      role="group"
      data-slot="command-group"
      aria-labelledby={props.heading ? id : undefined}
      class={cn("not-first:mt-1 [&:not(:has([data-slot=command-item]:not([hidden])))]:hidden", props.class)}
      {...rest}
    >
      <Show when={props.heading}>
        <div
          id={id}
          data-slot="command-group-heading"
          class={cn("text-ui-sm text-muted-foreground", cmd.palette() ? "px-3 pt-1.5 pb-1 font-medium" : "px-2 pt-1.5 pb-1")}
        >
          {props.heading}
        </div>
      </Show>
      {props.children}
    </div>
  );
}

export function CommandSeparator(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const cmd = useCommand();
  const rest = omit(props, "class");
  return (
    <Show when={!cmd.search()}>
      <div role="separator" data-slot="command-separator" class={cn("mx-2 my-1 h-px bg-border", props.class)} {...rest} />
    </Show>
  );
}

export type CommandItemProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  /** Identity and search text. Defaults to the item's text, without its shortcut. */
  value?: string;
  /** Extra words that match this item. */
  keywords?: string[];
  disabled?: boolean;
  onSelect?: (value: string) => void;
};

export function CommandItem(props: CommandItemProps) {
  const cmd = useCommand();
  const rest = omit(props, "value", "keywords", "disabled", "onSelect", "class", "children", "onClick");
  const [text, setText] = createSignal("");
  let el!: HTMLDivElement;
  onSettled(() => {
    const clone = el.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("[data-slot=command-shortcut]").forEach((n) => n.remove());
    setText((clone.textContent ?? "").trim());
  });
  const value = () => props.value ?? text();
  const hidden = () => cmd.shouldFilter() && !!cmd.search() && cmd.filter(value(), cmd.search(), props.keywords) <= 0;
  const selected = () => cmd.active() === value();
  return (
    <div
      ref={el}
      id={`${cmd.listId}-${encodeURIComponent(value())}`}
      role="option"
      hidden={hidden()}
      aria-selected={selected() ? "true" : "false"}
      aria-disabled={props.disabled ? "true" : undefined}
      data-slot="command-item"
      data-value={value()}
      data-selected={selected() ? "" : undefined}
      data-disabled={props.disabled ? "" : undefined}
      onPointerMove={() => !props.disabled && !selected() && cmd.setActive(value())}
      onPointerDown={(e) => e.preventDefault()}
      onClick={(e) => {
        if (typeof props.onClick === "function") (props.onClick as (e: MouseEvent) => void)(e);
        if (!props.disabled && !e.defaultPrevented) props.onSelect?.(value());
      }}
      class={cn(
        "relative flex cursor-default items-center rounded-inner outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-64 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground data-selected:[&_svg:not([class*='text-'])]:text-foreground",
        // Palette rows are taller; their corners follow the sheet's (rounded-inner = sheet radius − padding).
        cmd.palette() ? "min-h-8 gap-2.5 px-3 text-ui" : "min-h-8 gap-2 px-2 text-ui",
        props.class,
      )}
      {...rest}
    >
      {props.children}
    </div>
  );
}

export type CommandVirtualItemsProps<T> = {
  /** Every item; only the rows in view render. */
  items: readonly T[];
  /** The row's value (its identity and search text), the same `value` its CommandItem gets. */
  value: (item: T) => string;
  /** Extra words that match an item. */
  keywords?: (item: T) => string[];
  /** Renders one row; return a `CommandItem` with the same `value`. */
  children: (item: T) => JSX.Element;
  /** Row height before measuring. Default 32. */
  estimateSize?: number;
  class?: string;
};

/**
 * Thousands of rows in a Command: only the ones in view render. Filtering runs on the data with
 * the Command's filter, and the arrow keys, Home/End and Enter reach rows that are not rendered.
 *
 *   <CommandVirtualItems items={files} value={(f) => f.path}>
 *     {(f) => <CommandItem value={f.path} onSelect={open}>{f.path}</CommandItem>}
 *   </CommandVirtualItems>
 */
export function CommandVirtualItems<T>(props: CommandVirtualItemsProps<T>) {
  const cmd = useCommand();
  const shown = () => {
    const q = cmd.search();
    if (!cmd.shouldFilter() || !q) return props.items;
    return props.items.filter((item) => cmd.filter(props.value(item), q, props.keywords?.(item)) > 0);
  };
  return (
    <VirtualItems
      items={shown()}
      value={props.value}
      estimateSize={props.estimateSize ?? 32}
      register={cmd.registerSource}
      onValuesChange={cmd.refresh}
      rowSelector={(v) => `[data-slot=command-item][data-value="${v}"]`}
      class={props.class}
    >
      {props.children}
    </VirtualItems>
  );
}

export function CommandShortcut(props: JSX.HTMLAttributes<HTMLSpanElement>) {
  const rest = omit(props, "class");
  return <span data-slot="command-shortcut" class={cn("ms-auto ps-4 text-ui-xs tracking-widest text-muted-foreground/72", props.class)} {...rest} />;
}

/**
 * A row under the list for key hints or a status, e.g. ↑↓ Navigate · ↵ Open · Esc Close. Hints
 * repeat what the keyboard already does, so mark a hints-only footer `aria-hidden`.
 */
export function CommandFooter(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const cmd = useCommand();
  const rest = omit(props, "class");
  return (
    <div
      data-slot="command-footer"
      class={cn(
        "flex shrink-0 items-center justify-end text-ui-sm text-muted-foreground [&>span]:flex [&>span]:items-center [&>span]:gap-1.5",
        cmd.palette() ? "h-10 gap-4 px-5" : "h-9 gap-3 border-t border-border px-3",
        props.class,
      )}
      {...rest}
    />
  );
}

export type CommandDialogProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Accessible name of the dialog. Default "Command palette". */
  title?: string;
  class?: string;
  children?: JSX.Element;
  /** Props for the inner Command (filter, loop, search…). */
  commandProps?: Omit<CommandProps, "children">;
  /** Classes for the backdrop. `bg-transparent` floats the palette over the page, undimmed. */
  overlayClass?: string;
  /** `palette`: the roomy ⌘K sheet (see `Command`), wider, floating over the page undimmed. */
  size?: "default" | "palette";
};

/** The same Command in a centred dialog, for a ⌘K palette. Opening it focuses the input. */
export function CommandDialog(props: CommandDialogProps) {
  const labels = useLabels("command");
  // Often opened by a shortcut or a plain button rather than a Trigger part, which the
  // primitive would return focus to; so remember what had focus and return there.
  let returnTo: HTMLElement | null = null;
  // A palette is usually opened from a keyboard shortcut. Mounting the dialog inside that keydown
  // leaves the primitive's Escape handling unarmed, so a controlled open waits one frame.
  const [shown, setShown] = createSignal(untrack(() => !!props.open));
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return void setShown(false);
      const id = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(id);
    },
  );
  // Mounting a palette (Kobalte's presence forces a page layout, then the rows render) is one long
  // task. An animation keyed to mount starts its clock inside that task and is mostly over by the
  // first paint, so the panel pops. Hold it invisible and start the motion a frame after mount.
  const [entered, setEntered] = createSignal(false, { ownedWrite: true });
  const state = createOverlayState({
    get open() {
      return props.open === undefined ? undefined : shown();
    },
    get defaultOpen() {
      return props.defaultOpen;
    },
    onOpenChange: (open) => props.onOpenChange?.(open),
  });
  return (
    <KDialog.Root open={state.open()} onOpenChange={state.setOpen} forceMount={state.forceMount()}>
      <KDialog.Portal>
        <KDialog.Overlay
          data-slot="command-dialog-backdrop"
          class={cn("fixed inset-0 z-50", props.size === "palette" ? "bg-transparent" : "bg-black/30", backdropMotion, props.overlayClass)}
        />
        <KDialog.Content
          data-slot="command-dialog"
          ref={(el) => {
            setEntered(false);
            requestAnimationFrame(() => el.isConnected && setEntered(true));
          }}
          data-entered={entered() ? "" : undefined}
          onOpenAutoFocus={() => (returnTo = document.activeElement as HTMLElement | null)}
          onCloseAutoFocus={(e: Event) => {
            if (!returnTo?.isConnected || returnTo === document.body) return;
            e.preventDefault();
            returnTo.focus({ preventScroll: true });
          }}
          class={cn(
            "fixed left-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 overflow-hidden outline-none",
            // Undimmed, so light mode lifts the sheet with a soft shadow; dark stays flat, set apart by tone
            // and the sheet's hairline border (a palette is a focal surface).
            props.size === "palette"
              ? "top-[12vh] max-w-xl rounded-overlay shadow-[0_12px_32px_-10px_rgb(0_0_0/0.18),0_32px_72px_-28px_rgb(0_0_0/0.25)] dark:shadow-none"
              : "top-[14vh] max-w-lg rounded-xl shadow-xl",
            "data-expanded:not-data-entered:opacity-0",
            paletteMotion,
            props.class,
          )}
        >
          <KDialog.Title class="sr-only">{props.title ?? labels().title}</KDialog.Title>
          <Command size={props.size} {...props.commandProps}>
            {props.children}
          </Command>
        </KDialog.Content>
      </KDialog.Portal>
    </KDialog.Root>
  );
}
