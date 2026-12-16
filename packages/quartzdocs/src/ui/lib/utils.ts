import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
// Side effect: marks pointer-caused focus so keyboard focus alone shows (see the theme's "Keyboard focus").
import "./focus-modality";

// The theme adds a 13px desktop type scale (text-ui-2xs … text-ui-lg) and concentric radius
// utilities. Teach tailwind-merge about them so `cn("text-ui", "text-muted-foreground")` keeps both.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["ui", "ui-lg", "ui-sm", "ui-xs", "ui-2xs"] }],
      rounded: [{ rounded: ["inner", "control", "control-md", "control-sm"] }],
      "rounded-t": [{ "rounded-t": ["inner"] }],
      "rounded-b": [{ "rounded-b": ["inner"] }],
      "rounded-s": [{ "rounded-s": ["inner"] }],
      "rounded-e": [{ "rounded-e": ["inner"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** DOM attributes for parts rendered by a Kobalte primitive, whose `id` must be a plain string. */
export type KobalteAttrs<T> = Omit<T, "id" | "style"> & { id?: string; style?: string | import("@solidjs/web").JSX.CSSProperties };

/**
 * True while an IME (pinyin, zhuyin, kana, Hangul) is composing. Its Enter confirms a character and
 * its Escape cancels the composition, so neither should submit, add or cancel anything, and its
 * input is not yet the text the person means. Safari reports the confirming keydown with
 * isComposing false but keyCode 229.
 */
export function composing(e: KeyboardEvent | InputEvent): boolean {
  return e.isComposing || (e as KeyboardEvent).keyCode === 229;
}
