import type { JSX } from "@solidjs/web";
import { For, Show, createMemo, createSignal, omit, onSettled } from "solid-js";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

export const kbdVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-0.5 surface-kbd font-mono font-medium select-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      size: {
        sm: "h-4.5 min-w-4.5 rounded-sm px-1 text-ui-2xs [&_svg:not([class*='size-'])]:size-2.5",
        default: "h-5.5 min-w-5.5 rounded-md px-1.5 text-ui-xs [&_svg:not([class*='size-'])]:size-3",
        lg: "h-6.5 min-w-6.5 rounded-md px-2 text-ui-sm [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: { size: "default" },
  },
);

export type KbdPlatform = "mac" | "other";

export type KbdProps = JSX.HTMLAttributes<HTMLElement> &
  VariantProps<typeof kbdVariants> & {
    /**
     * One key or a combo in one chip, e.g. "esc" or ["mod", "K"]. Named keys: mod (⌘ on a Mac, Ctrl
     * elsewhere), cmd, ctrl, alt, shift, enter, esc, tab, space, backspace, delete, up, down, left,
     * right, pageup, pagedown, home, end; anything else shows as it is. Screen readers hear the
     * names spelled out ("Command K"). Leave it out to show the children as one key.
     */
    keys?: string | readonly string[];
    /** Draw the keys for a Mac (⌘ ⌥ ⇧) or for Windows and Linux (Ctrl, Alt, Shift). Detected when left out. */
    platform?: KbdPlatform;
  };

type Named = { mac: string; other: string; spoken: [mac: string, other: string] };
const NAMED: Record<string, Named> = {
  mod: { mac: "⌘", other: "Ctrl", spoken: ["Command", "Control"] },
  cmd: { mac: "⌘", other: "⌘", spoken: ["Command", "Command"] },
  ctrl: { mac: "⌃", other: "Ctrl", spoken: ["Control", "Control"] },
  alt: { mac: "⌥", other: "Alt", spoken: ["Option", "Alt"] },
  shift: { mac: "⇧", other: "Shift", spoken: ["Shift", "Shift"] },
  enter: { mac: "↵", other: "Enter", spoken: ["Return", "Enter"] },
  esc: { mac: "Esc", other: "Esc", spoken: ["Escape", "Escape"] },
  tab: { mac: "Tab", other: "Tab", spoken: ["Tab", "Tab"] },
  space: { mac: "Space", other: "Space", spoken: ["Space", "Space"] },
  backspace: { mac: "⌫", other: "Backspace", spoken: ["Delete", "Backspace"] },
  delete: { mac: "⌦", other: "Del", spoken: ["Forward delete", "Delete"] },
  up: { mac: "↑", other: "↑", spoken: ["Up arrow", "Up arrow"] },
  down: { mac: "↓", other: "↓", spoken: ["Down arrow", "Down arrow"] },
  left: { mac: "←", other: "←", spoken: ["Left arrow", "Left arrow"] },
  right: { mac: "→", other: "→", spoken: ["Right arrow", "Right arrow"] },
  pageup: { mac: "PgUp", other: "PgUp", spoken: ["Page up", "Page up"] },
  pagedown: { mac: "PgDn", other: "PgDn", spoken: ["Page down", "Page down"] },
  home: { mac: "Home", other: "Home", spoken: ["Home", "Home"] },
  end: { mac: "End", other: "End", spoken: ["End", "End"] },
};
/** Other spellings people use for the same key. */
const ALIAS: Record<string, string> = {
  command: "cmd",
  meta: "cmd",
  "⌘": "cmd",
  control: "ctrl",
  option: "alt",
  opt: "alt",
  return: "enter",
  escape: "esc",
  del: "delete",
  arrowup: "up",
  arrowdown: "down",
  arrowleft: "left",
  arrowright: "right",
  pgup: "pageup",
  pgdn: "pagedown",
};
/** Spoken names for punctuation a screen reader might skip. */
const SPOKEN: Record<string, string> = {
  ".": "Period",
  ",": "Comma",
  "/": "Slash",
  "\\": "Backslash",
  "?": "Question mark",
  "[": "Left bracket",
  "]": "Right bracket",
  "-": "Minus",
  "+": "Plus",
  "=": "Equals",
  ";": "Semicolon",
  "'": "Quote",
  "`": "Backtick",
};

function describe(raw: string, os: KbdPlatform) {
  const key = raw.trim();
  const named = NAMED[ALIAS[key.toLowerCase()] ?? key.toLowerCase()];
  if (named) return { label: os === "mac" ? named.mac : named.other, spoken: named.spoken[os === "mac" ? 0 : 1] };
  // A single letter reads as a capital, like on the key itself.
  const label = key.length === 1 ? key.toUpperCase() : key;
  return { label, spoken: SPOKEN[key] ?? label };
}

const isMac = () => {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || nav.platform || nav.userAgent || "");
};

/** One key or a combo. Inside a tooltip or a primary button it picks up a muted fill instead of a chip. */
export function Kbd(props: KbdProps) {
  const rest = omit(props, "class", "size", "keys", "platform", "children");
  // "other" on the server and while hydrating, then the real platform, so the markup always matches.
  const [detected, setDetected] = createSignal<KbdPlatform>("other");
  onSettled(() => void (props.keys != null && props.platform === undefined && isMac() && setDetected("mac")));
  const parts = createMemo(() => {
    const list = props.keys == null ? [] : typeof props.keys === "string" ? [props.keys] : [...props.keys];
    const os = props.platform ?? detected();
    return list.filter((k) => typeof k === "string" && k.trim() !== "").map((k) => describe(k, os));
  });
  return (
    <kbd data-slot="kbd" data-size={props.size ?? "default"} dir="ltr" class={cn(kbdVariants({ size: props.size }), props.class)} {...rest}>
      <Show when={parts().length} fallback={props.children}>
        {/* The glyphs are for the eye; the spelled-out names for screen readers ("Command Shift P"). */}
        <span aria-hidden="true" class="inline-flex items-center gap-0.5">
          <For each={parts()}>{(p) => <span>{p.label}</span>}</For>
        </span>
        <span class="sr-only">{parts().map((p) => p.spoken).join(" ")}</span>
      </Show>
    </kbd>
  );
}

/** Keys pressed together or in sequence, spaced evenly. */
export function KbdGroup(props: JSX.HTMLAttributes<HTMLElement>) {
  const rest = omit(props, "class");
  return <kbd data-slot="kbd-group" dir="ltr" class={cn("inline-flex items-center gap-1 align-middle", props.class)} {...rest} />;
}
