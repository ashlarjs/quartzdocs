import { createSignal, For, onSettled } from "solid-js";

const ACCENTS = ["neutral", "blue", "green", "orange", "rose", "violet"] as const;
type Accent = (typeof ACCENTS)[number];
/** Previews an accent: sets `data-accent` on <html> until the page is left. Neutral removes it. */
export function AccentPicker() {
  const [accent, setAccent] = createSignal<Accent>("neutral");

  onSettled(() => () => document.documentElement.removeAttribute("data-accent"));

  function apply(next: Accent) {
    setAccent(next);
    const root = document.documentElement;
    if (next === "neutral") root.removeAttribute("data-accent");
    else root.dataset.accent = next;
  }

  return (
    <div
      data-slot="accent-picker"
      role="radiogroup"
      aria-label="Accent"
      class="not-typeset flex flex-wrap gap-2"
    >
      <For each={ACCENTS}>
        {(name) => (
          <button
            type="button"
            role="radio"
            aria-checked={accent() === name ? "true" : "false"}
            data-accent={name}
            onClick={() => apply(name)}
            class="flex h-8 items-center gap-2 rounded-full bg-secondary ps-1.5 pe-3 text-ui font-medium capitalize outline-none transition-colors duration-instant hover:bg-fill-active focus-key:focus-border aria-checked:bg-foreground aria-checked:text-background"
          >
            <span class="size-5 rounded-full bg-primary shadow-[inset_0_0_0_1px_var(--border)]" />
            {name}
          </button>
        )}
      </For>
    </div>
  );
}
