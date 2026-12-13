import { Tabs, TabsList, TabsPanel, TabsTab } from "./tabs";
import type { JSX } from "@solidjs/web";
import { For, Show, createMemo, createSignal, omit, onSettled } from "solid-js";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";
import { CodeCopyButton } from "./code-block";

/*
 * One shell command on a bar with a copy button; `CommandGroup` puts variants of it (npm, pnpm, yarn)
 * on tabs, and `PromptCopy` is the multi-line version for prompts. The command scrolls sideways when
 * it does not fit; the prompt glyph is decoration and never ends up in the copy.
 *
 *   <CommandCopy command="pnpm dlx shadcn add button" />
 */

export const commandCopyVariants = cva("flex h-10 w-full min-w-0 items-center gap-2 ps-3 pe-1.5 text-ui text-card-foreground", {
  variants: {
    variant: {
      // The button sits 6px from the bar's edge, so its corners follow the bar's.
      default: "frame-xl frame-inset-1.5 bg-secondary/75 dark:bg-card",
      floating: "frame-xl frame-inset-1.5 bg-card/80 shadow-xl backdrop-blur-xl",
      /** Inside your own frame: the row is just the command line. */
      plain: "bg-transparent",
    },
  },
  defaultVariants: { variant: "default" },
});

function Command(props: { command: string; prompt?: JSX.Element | null }) {
  return (
    <code data-slot="command-copy-command" class="min-w-0 flex-1 overflow-x-auto text-start font-mono whitespace-nowrap scrollbar-none">
      <Show when={props.prompt !== null}>
        <span aria-hidden="true" class="text-muted-foreground select-none">
          {props.prompt ?? "$"}{" "}
        </span>
      </Show>
      {props.command}
    </code>
  );
}

export type CommandCopyProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "children"> &
  VariantProps<typeof commandCopyVariants> & {
    /** The command, exactly as it is copied. */
    command: string;
    /** Glyph before the command; `null` hides it. Default "$". */
    prompt?: JSX.Element | null;
    /** Accessible name of the copy button. Default "Copy command". */
    label?: string;
    /** Called after the command reaches the clipboard. */
    onCopy?: (command: string) => void;
  };

export function CommandCopy(props: CommandCopyProps) {
  const rest = omit(props, "command", "prompt", "label", "onCopy", "variant", "class");
  return (
    <div
      data-slot="command-copy"
      data-variant={props.variant ?? "default"}
      class={cn(commandCopyVariants({ variant: props.variant }), props.class)}
      {...rest}
    >
      <Command command={props.command} prompt={props.prompt} />
      <CodeCopyButton value={() => props.command} label={props.label ?? "Copy command"} onCopy={props.onCopy} class="rounded-inner" />
    </div>
  );
}

export type CommandGroupItem = { value: string; command: string; label?: string };

export type CommandGroupProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** One entry per variant of the command, in tab order. */
  items: readonly CommandGroupItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Remember the picked tab in localStorage under this key and keep groups with the same key in sync. */
  storageKey?: string;
  /** Glyph before the command; `null` hides it. */
  prompt?: JSX.Element | null;
  /** Accessible name of the tab list. Default "Package manager". */
  label?: string;
};

/** Same-tab broadcast, so every group with one storageKey switches together. */
const STORAGE_EVENT = "command-group-change";

function readStored(key: string, values: readonly string[]) {
  try {
    const stored = localStorage.getItem(key);
    return stored && values.includes(stored) ? stored : undefined;
  } catch {
    return undefined;
  }
}

/** Tabs and command in a concentric tray: tab chips and the copy button on top, the command under them. */
export function CommandGroup(props: CommandGroupProps) {
  const rest = omit(props, "items", "value", "defaultValue", "onValueChange", "storageKey", "prompt", "label", "class");
  const values = createMemo(() => props.items.map((i) => i.value));
  const [internal, setInternal] = createSignal(props.defaultValue);
  const current = createMemo(() => {
    const v = props.value ?? internal();
    return v !== undefined && values().includes(v) ? v : values()[0];
  });
  const active = createMemo(() => props.items.find((i) => i.value === current()) ?? props.items[0]);

  const select = (next: string) => {
    setInternal(next);
    props.onValueChange?.(next);
    if (!props.storageKey) return;
    try {
      localStorage.setItem(props.storageKey, next);
    } catch {
      // Storage can be unavailable (private mode, sandboxed frames).
    }
    window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { storageKey: props.storageKey, value: next } }));
  };

  // Restore the remembered tab and follow other groups that share the key.
  const [hydrated, setHydrated] = createSignal(false, { ownedWrite: true });
  onSettled(() => {
    setHydrated(true);
    const key = props.storageKey;
    if (!key) return;
    const stored = readStored(key, values());
    if (stored) setInternal(stored);
    const onCustom = (e: Event) => {
      const d = (e as CustomEvent<{ storageKey: string; value: string }>).detail;
      if (d?.storageKey === key && values().includes(d.value)) setInternal(d.value);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === key && e.newValue && values().includes(e.newValue)) setInternal(e.newValue);
    };
    window.addEventListener(STORAGE_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(STORAGE_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  });

  return (
    <Show when={active()}>
      <div
        data-slot="command-group"
        data-storage-key={props.storageKey}
        data-hydrated={hydrated() ? "" : undefined}
        class={cn("frame-xl frame-p-1.5 overflow-hidden surface-tray text-ui", props.class)}
        {...rest}
      >
        <Tabs value={current()} onChange={select} class="flex flex-col gap-1.5">
          <div data-slot="command-group-header" class="flex h-7 items-center justify-between gap-2">
            <TabsList variant="ghost" size="sm" aria-label={props.label ?? "Package manager"} class="min-w-0 shrink [&_[data-slot=tabs-indicator]]:bg-fill-active">
              <For each={props.items}>
                {(item) => (
                  <TabsTab
                    value={item.value}
                    data-value={item.value}
                    class="font-mono"
                  >
                    {item.label ?? item.value}
                  </TabsTab>
                )}
              </For>
            </TabsList>
            <CodeCopyButton value={() => active()!.command} label="Copy command" class="rounded-inner" />
          </div>
          <For each={props.items}>
            {(item) => (
              // Every panel is in the page, so the head script can show the remembered one before hydration.
              <TabsPanel forceMount value={item.value} data-value={item.value} class="hidden outline-none focus-key:focus-border data-selected:block">
                <div class="flex min-h-11 items-center surface-panel px-3.5 py-2">
                  <Command command={item.command} prompt={props.prompt} />
                </div>
              </TabsPanel>
            )}
          </For>
        </Tabs>
      </div>
    </Show>
  );
}

export type PromptCopyProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "title"> & {
  /** The prompt, exactly as it is copied. Line breaks are kept. */
  text: string;
  /** Shown on the title bar, such as "Prompt" or what the prompt does. */
  title?: JSX.Element;
  /** Accessible name of the copy button. Default "Copy prompt". */
  label?: string;
  /** Called after the text reaches the clipboard. */
  onCopy?: (text: string) => void;
};

/** Multi-line text to copy, such as a prompt for an agent: a title bar with the copy button, the text under it. */
export function PromptCopy(props: PromptCopyProps) {
  const rest = omit(props, "text", "title", "label", "onCopy", "class");
  return (
    <div
      data-slot="prompt-copy"
      class={cn("flex flex-col gap-1.5 frame-xl frame-p-1.5 overflow-hidden surface-tray text-ui", props.class)}
      {...rest}
    >
      <div data-slot="prompt-copy-header" class="flex h-7 items-center justify-between gap-2">
        <Show when={props.title} fallback={<span />}>
          <div data-slot="prompt-copy-title" class="inline-flex h-7 min-w-0 items-center surface-panel px-3 text-ui-sm font-medium text-foreground">
            <span class="truncate">{props.title}</span>
          </div>
        </Show>
        <CodeCopyButton value={() => props.text} label={props.label ?? "Copy prompt"} onCopy={props.onCopy} class="rounded-inner" />
      </div>
      <div
        data-slot="prompt-copy-text"
        class="surface-panel px-3.5 py-2.5 text-start leading-relaxed text-pretty break-words whitespace-pre-wrap"
      >
        {props.text}
      </div>
    </div>
  );
}

/**
 * An inline script for the page `<head>` that shows the remembered tab of every CommandGroup with
 * this `storageKey` before it hydrates, so the page never paints the default and then flips. It
 * adds one style rule scoped to groups not yet hydrated, and only where the remembered value is
 * one of the group's tabs. `<script is:inline set:html={commandGroupScript("package-manager")} />`
 */
export function commandGroupScript(storageKey: string) {
  return `(function(){try{var k=${JSON.stringify(storageKey)},v=localStorage.getItem(k);if(!v)return;if(/["\\\\]/.test(v))return;var e=v;var g='[data-storage-key="'+k+'"]:not([data-hydrated]):has([role=tabpanel][data-value="'+e+'"]) ';var s=document.createElement("style");s.textContent=g+'[role=tabpanel]{display:none!important}'+g+'[role=tabpanel][data-value="'+e+'"]{display:block!important}'+g+'[role=tab][data-selected]{background:transparent!important;color:var(--muted-foreground)!important;box-shadow:none!important}'+g+'[role=tab][data-value="'+e+'"]{background:var(--card)!important;color:var(--foreground)!important;box-shadow:var(--skeuo-raised)!important}';document.head.appendChild(s)}catch(_){}})()`;
}
