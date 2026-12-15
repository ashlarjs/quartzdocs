// Namespace import: `Dialog.Content` on the merged root is replaced by AlertDialogContent once
// @kobalte/core/alert-dialog loads (it Object.assigns onto the same function), the named exports are not.
import * as KDialog from "@kobalte/core/dialog";
import type { JSX } from "@solidjs/web";
import { Show, createContext, createEffect, createSignal, createUniqueId, omit, onSettled, untrack, useContext, type Accessor } from "solid-js";
import { SearchIcon } from "../icons";
import { createOverlayState } from "../lib/presence";
import { backdropMotion, dialogMotion } from "../lib/motion";
import { cn } from "../lib/utils";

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
};

export function Command(props: CommandProps) {
  const rest = omit(props, "search", "onSearchChange", "filter", "shouldFilter", "loop", "class", "onKeyDown");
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

  const items = () => Array.from(root?.querySelectorAll<HTMLElement>(itemSelector) ?? []);

  // Keep the highlight on a visible item and count what is shown.
  const sync = () => {
    const list = items();
    setCount(list.length);
    if (!list.some((el) => valueOf(el) === active())) setActive(list[0] ? valueOf(list[0]) : null);
  };
  onSettled(() => {
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "data-disabled", "data-value"] });
    return () => mo.disconnect();
  });

  // A new search starts at the top.
  createEffect(search, () => {
    queueMicrotask(() => {
      const first = items()[0];
      setActive(first ? valueOf(first) : null);
      root?.querySelector("[data-slot=command-list]")?.scrollTo({ top: 0 });
    });
  });

  const move = (step: number | "first" | "last") => {
    const list = items();
    if (!list.length) return;
    const at = list.findIndex((el) => valueOf(el) === active());
    let next = step === "first" ? 0 : step === "last" ? list.length - 1 : at + step;
    if (props.loop) next = (next + list.length) % list.length;
    next = Math.max(0, Math.min(list.length - 1, next));
    setActive(valueOf(list[next]));
    list[next].scrollIntoView({ block: "nearest" });
  };

  const ctx: CommandContextValue = {
    search,
    setSearch,
    active,
    setActive,
    filter: (...a) => (props.filter ?? defaultFilter)(...a),
    shouldFilter: () => props.shouldFilter !== false,
    count,
    listId,
  };

  return (
    <CommandContext value={ctx}>
      <div
        ref={root}
        data-slot="command"
        onKeyDown={(e) => {
          if (typeof props.onKeyDown === "function") (props.onKeyDown as (e: KeyboardEvent) => void)(e);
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
            const el = items().find((x) => valueOf(x) === active());
            if (el) {
              e.preventDefault();
              el.click();
            }
          }
        }}
        class={cn("flex w-full flex-col overflow-hidden frame-xl border border-border bg-popover text-popover-foreground", props.class)}
        {...rest}
      />
    </CommandContext>
  );
}

export function CommandInput(props: Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "value">) {
  const cmd = useCommand();
  const rest = omit(props, "class", "onInput", "onCompositionEnd");
  return (
    <div data-slot="command-input-wrapper" class="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3 focus-key-within:border-focus">
      <SearchIcon class="size-4 shrink-0 text-muted-foreground" />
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
          if ((e as unknown as InputEvent).isComposing) return;
          cmd.setSearch(e.currentTarget.value);
        }}
        onCompositionEnd={(e) => cmd.setSearch(e.currentTarget.value)}
        class={cn("h-full min-w-0 flex-1 bg-transparent text-ui outline-none placeholder:text-muted-foreground/72", props.class)}
        {...rest}
      />
    </div>
  );
}

export function CommandList(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const cmd = useCommand();
  const rest = omit(props, "class");
  return (
    <div
      id={cmd.listId}
      role="listbox"
      data-slot="command-list"
      class={cn("frame-inner frame-p-1 max-h-80 scroll-py-1 overflow-y-auto overscroll-contain", props.class)}
      {...rest}
    />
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
        <div id={id} data-slot="command-group-heading" class="px-2 pt-1.5 pb-1 text-ui-sm text-muted-foreground">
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
        "relative flex min-h-8 cursor-default items-center gap-2 rounded-inner px-2 text-ui outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-64 data-selected:bg-secondary [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground data-selected:[&_svg:not([class*='text-'])]:text-foreground",
        props.class,
      )}
      {...rest}
    >
      {props.children}
    </div>
  );
}

export function CommandShortcut(props: JSX.HTMLAttributes<HTMLSpanElement>) {
  const rest = omit(props, "class");
  return <span data-slot="command-shortcut" class={cn("ms-auto ps-4 text-ui-xs tracking-widest text-muted-foreground/72", props.class)} {...rest} />;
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
};

/** The same Command in a centred dialog, for a ⌘K palette. Opening it focuses the input. */
export function CommandDialog(props: CommandDialogProps) {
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
          class={cn("fixed inset-0 z-50 bg-black/30", backdropMotion, props.overlayClass)}
        />
        <KDialog.Content
          data-slot="command-dialog"
          onOpenAutoFocus={() => (returnTo = document.activeElement as HTMLElement | null)}
          onCloseAutoFocus={(e: Event) => {
            if (!returnTo?.isConnected || returnTo === document.body) return;
            e.preventDefault();
            returnTo.focus({ preventScroll: true });
          }}
          class={cn(
            "fixed top-[14vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-xl shadow-xl outline-none",
            dialogMotion,
            props.class,
          )}
        >
          <KDialog.Title class="sr-only">{props.title ?? "Command palette"}</KDialog.Title>
          <Command {...props.commandProps}>{props.children}</Command>
        </KDialog.Content>
      </KDialog.Portal>
    </KDialog.Root>
  );
}
