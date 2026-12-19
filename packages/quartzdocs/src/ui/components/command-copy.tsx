import { Tabs as KTabs } from "@kobalte/core/tabs";
import { Tabs, TabsList, TabsTab } from "./tabs";
import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createMemo, createSignal, omit, onSettled } from "solid-js";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";
import { animate } from "motion";
import { DURATION, EASE_OUT, FADE_REDUCED, SPRING_TABS, reducedMotion } from "../lib/motion";
import { CodeCopyButton, codeCopyButtonClass, codePanelClass, codeTabClass, codeTrayClass, ghostOf } from "./code-block";
import { useLabels } from "./locale-provider";

/*
 * One shell command with a copy button; `CommandGroup` puts variants of it (npm, pnpm, yarn) on pill
 * tabs, and `PromptCopy` is the multi-line version for prompts. CommandCopy is one pill; the group and
 * the prompt are a tray holding one inset panel, with the tabs or title and a round copy button on the
 * tray. The command reads quietly up to the thing it adds (the item, URL or packages), which stays in
 * full ink; the prompt glyph never ends up in the copy, and one click selects the whole command.
 *
 *   <CommandCopy command="pnpm dlx shadcn add button" />
 */

/** The same tray, panel and round copy button as CodeBlock. */
const tray = codeTrayClass;
const panel = codePanelClass;
const copyButton = codeCopyButtonClass;

export const commandCopyVariants = cva("flex h-11 w-full min-w-0 items-center gap-2 rounded-full ps-4.5 pe-1.5 text-ui text-foreground", {
  variants: {
    variant: {
      default: "bg-well dark:bg-card",
      floating: "bg-card/80 shadow-xl backdrop-blur-xl",
      /** Inside your own frame: the row is just the command line. */
      plain: "bg-transparent",
    },
  },
  defaultVariants: { variant: "default" },
});

/** Words after which a command names what it adds; those keep full ink, the rest is quieter. */
const VERBS = new Set(["add", "install", "i", "create", "init"]);

type Word = { text: string; space: boolean; target: boolean };

function Command(props: { command: string; prompt?: JSX.Element | null }) {
  // One span per word, so a switch between package managers can move the words both commands share.
  const words = createMemo((): Word[] => {
    const list = props.command.split(" ");
    let at = list.length - 1;
    while (at >= 0 && !VERBS.has(list[at]!)) at--;
    const lead = at < 0 || at === list.length - 1 ? -1 : at;
    return list.map((text, i) => ({ text, space: i > 0, target: i > lead }));
  });
  return (
    <code
      data-slot="command-copy-command"
      class="min-w-0 flex-1 overflow-x-auto text-start font-mono whitespace-nowrap scrollbar-none scroll-fade-x"
    >
      <Show when={props.prompt !== null}>
        <span aria-hidden="true" class="me-2 text-muted-foreground/60 select-none">
          {props.prompt ?? "$"}
        </span>
      </Show>
      <span class="select-all">
        <For each={words()}>
          {(w) => (
            <>
              {w.space ? " " : ""}
              <span data-word class={cn("inline-block", w.target ? "font-medium text-foreground" : "text-muted-foreground")}>
                {w.text}
              </span>
            </>
          )}
        </For>
      </span>
    </code>
  );
}

const SELECTED_COMMAND = '[role="tabpanel"][data-selected] [data-slot="command-copy-command"]';

type WordSnapshot = { text: string; left: number; ghost?: HTMLElement };

/** Captures the currently selected command's words just before the tab changes. */
function captureCommand(root: HTMLElement | undefined): WordSnapshot[] | null {
  if (!root) return null;
  const words = [...root.querySelectorAll<HTMLElement>(`${SELECTED_COMMAND} [data-word]`)];
  if (!words.length) return null;
  const reduced = reducedMotion();
  return words.map((el) => ({
    text: el.textContent ?? "",
    left: el.getBoundingClientRect().left,
    ghost: reduced ? undefined : ghostOf(el, root),
  }));
}

/**
 * Morphs one command into the next right after the DOM commits (before paint): words both commands
 * share glide to their new place with the tab chip's spring, the others cross-fade where they stand.
 */
function applyCommandMorph(root: HTMLElement | undefined, before: WordSnapshot[]) {
  if (!root) return;
  for (const old of root.querySelectorAll<HTMLElement>("[data-morph-ghost]")) old.remove();
  const command = root.querySelector<HTMLElement>(SELECTED_COMMAND);
  if (!command) return;
  if (reducedMotion()) {
    animate(command, { opacity: [0, 1] }, FADE_REDUCED);
    return;
  }
  const unused = new Set(before);
  for (const el of command.querySelectorAll<HTMLElement>("[data-word]")) {
    const match = [...unused].find((w) => w.text === el.textContent);
    if (match) {
      unused.delete(match);
      const dx = match.left - el.getBoundingClientRect().left;
      if (Math.abs(dx) > 0.5) animate(el, { x: [dx, 0] }, SPRING_TABS);
    } else {
      animate(el, { opacity: [0, 1], filter: ["blur(2px)", "blur(0px)"] }, { duration: DURATION.standard, ease: EASE_OUT, delay: 0.04 });
    }
  }
  for (const w of unused) {
    if (!w.ghost) continue;
    w.ghost.setAttribute("data-morph-ghost", "");
    root.append(w.ghost);
    animate(w.ghost, { opacity: [1, 0], filter: ["blur(0px)", "blur(2px)"] }, { duration: DURATION.quick, ease: EASE_OUT }).finished.then(() => w.ghost!.remove());
  }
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
  const labels = useLabels("commandCopy");
  const rest = omit(props, "command", "prompt", "label", "onCopy", "variant", "class");
  return (
    <div
      data-slot="command-copy"
      data-variant={props.variant ?? "default"}
      class={cn(commandCopyVariants({ variant: props.variant }), props.class)}
      {...rest}
    >
      <Command command={props.command} prompt={props.prompt} />
      <CodeCopyButton value={() => props.command} label={props.label ?? labels().copyCommand} onCopy={props.onCopy} class={copyButton} />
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

/** Pill tabs and a round copy button on a tray, the command in one inset panel under them. */
export function CommandGroup(props: CommandGroupProps) {
  const labels = useLabels("commandCopy");
  const rest = omit(props, "items", "value", "defaultValue", "onValueChange", "storageKey", "prompt", "label", "class");
  const values = createMemo(() => props.items.map((i) => i.value));
  const [internal, setInternal] = createSignal(props.defaultValue);
  const current = createMemo(() => {
    const v = props.value ?? internal();
    return v !== undefined && values().includes(v) ? v : values()[0];
  });
  const active = createMemo(() => props.items.find((i) => i.value === current()) ?? props.items[0]);

  let root: HTMLDivElement | undefined;
  let pendingMorph: WordSnapshot[] | null = null;

  const select = (next: string) => {
    if (next !== current()) pendingMorph = captureCommand(root);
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

  createEffect(
    () => current(),
    () => {
      const snapshot = pendingMorph;
      pendingMorph = null;
      if (snapshot) applyCommandMorph(root, snapshot);
    },
  );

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
        ref={(el: HTMLDivElement) => (root = el)}
        class={cn(tray, "relative", props.class)}
        {...rest}
      >
        <Tabs value={current()} onChange={select} class="flex flex-col gap-1.5">
          <div data-slot="command-group-header" class="flex items-center justify-between gap-2">
            <TabsList variant="ghost" size="sm" aria-label={props.label ?? labels().packageManager} class="min-w-0 shrink">
              <For each={props.items}>
                {(item) => (
                  <TabsTab value={item.value} data-value={item.value} class={codeTabClass}>
                    {item.label ?? item.value}
                  </TabsTab>
                )}
              </For>
            </TabsList>
            <CodeCopyButton value={() => active()!.command} label={labels().copyCommand} class={copyButton} />
          </div>
          {/* One persistent code container: switching tabs morphs only the command words inside it. */}
          <div class={cn(panel, "flex min-h-13 items-center px-4.5 py-3")}>
            <For each={props.items}>
              {(item) => (
                // Every panel is in the page, so the head script can show the remembered one before hydration.
                <KTabs.Content forceMount value={item.value} data-value={item.value} class="hidden min-w-0 flex-1 items-center outline-none focus-key:focus-border data-selected:flex">
                  <Command command={item.command} prompt={props.prompt} />
                </KTabs.Content>
              )}
            </For>
          </div>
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
  const labels = useLabels("commandCopy");
  const rest = omit(props, "text", "title", "label", "onCopy", "class");
  return (
    <div
      data-slot="prompt-copy"
      class={cn(tray, "flex flex-col gap-1.5", props.class)}
      {...rest}
    >
      <div data-slot="prompt-copy-header" class="flex items-center justify-between gap-2 ps-3.5">
        <span data-slot="prompt-copy-title" class="min-w-0 truncate text-ui-sm font-medium text-muted-foreground">
          {props.title}
        </span>
        <CodeCopyButton value={() => props.text} label={props.label ?? labels().copyPrompt} onCopy={props.onCopy} class={copyButton} />
      </div>
      <div
        data-slot="prompt-copy-text"
        class={cn(panel, "px-4.5 py-3.5 text-start leading-relaxed text-pretty break-words whitespace-pre-wrap text-foreground")}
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
  return `(function(){try{var k=${JSON.stringify(storageKey)},v=localStorage.getItem(k);if(!v)return;if(/["\\\\]/.test(v))return;var e=v;var g='[data-storage-key="'+k+'"]:not([data-hydrated]):has([role=tabpanel][data-value="'+e+'"]) ';var s=document.createElement("style");s.textContent=g+'[role=tabpanel]{display:none!important}'+g+'[role=tabpanel][data-value="'+e+'"]{display:flex!important}'+g+'[role=tab][data-selected]{color:var(--muted-foreground)!important;background:transparent!important}'+g+'[role=tab][data-value="'+e+'"]{color:var(--foreground)!important;background:var(--fill-active)!important}';document.head.appendChild(s)}catch(_){}})()`;
}
