import { RadioGroup as KRadioGroup } from "@kobalte/core/radio-group";
import { For, Show, createSignal, onSettled } from "solid-js";
import { CheckIcon } from "../icons";
import { cn } from "../lib/utils";
import { en, useLabels } from "./locale-provider";

/*
 * Accent colour picker for an app's appearance settings. Switches the accent roles the theme
 * defines (`theme-accents.css`) by setting `data-accent` on <html> (neutral, the default, has no
 * attribute) and remembers the pick in localStorage["accent"]. Each swatch carries its own
 * `data-accent`, so it is painted with that preset's `--primary` straight from the tokens.
 *
 *   <AccentPicker />                              ← self-contained
 *   const [accent, setAccent] = useAccent()       ← your own control
 */
export const ACCENTS = ["neutral", "blue", "green", "orange", "rose", "violet"] as const;
export type Accent = (typeof ACCENTS)[number];

/** English names; the LocaleProvider's `accentPicker` set translates them. */
export const ACCENT_LABELS: Record<Accent, string> = {
  neutral: en.accentPicker.neutral,
  blue: en.accentPicker.blue,
  green: en.accentPicker.green,
  orange: en.accentPicker.orange,
  rose: en.accentPicker.rose,
  violet: en.accentPicker.violet,
};

const STORAGE_KEY = "accent";
/** Same-tab broadcast so every picker stays in step (storage events only reach other tabs). */
export const ACCENT_CHANGE_EVENT = "ashlar-theme-change";

const isAccent = (v: unknown): v is Accent => typeof v === "string" && (ACCENTS as readonly string[]).includes(v);

function storedAccent(): Accent | undefined {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isAccent(stored)) return stored;
  } catch {
    // Storage can be unavailable (private mode, sandboxed iframes).
  }
}

function readAccent(): Accent {
  const attr = document.documentElement.getAttribute("data-accent");
  return isAccent(attr) ? attr : "neutral";
}

function applyAccent(accent: Accent) {
  const root = document.documentElement;
  if (accent === "neutral") root.removeAttribute("data-accent");
  else root.setAttribute("data-accent", accent);
  try {
    localStorage.setItem(STORAGE_KEY, accent);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(ACCENT_CHANGE_EVENT));
}

/** The current accent and a setter. Follows changes made anywhere on the page. */
export function useAccent(): [() => Accent, (accent: Accent) => void] {
  const [accent, setState] = createSignal<Accent>("neutral");
  onSettled(() => {
    const sync = () => setState(readAccent());
    const stored = storedAccent();
    if (stored && stored !== "neutral" && !document.documentElement.hasAttribute("data-accent")) {
      document.documentElement.setAttribute("data-accent", stored);
    }
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-accent"] });
    window.addEventListener(ACCENT_CHANGE_EVENT, sync);
    return () => {
      mo.disconnect();
      window.removeEventListener(ACCENT_CHANGE_EVENT, sync);
    };
  });
  const set = (next: Accent) => {
    setState(next);
    applyAccent(next);
  };
  return [accent, set];
}

export type AccentPickerProps = {
  /** Presets to offer, in order. Default all six. */
  accents?: readonly Accent[];
  /** Show the name under each swatch. */
  showLabels?: boolean;
  /** Names of the presets, e.g. translated. */
  labels?: Partial<Record<Accent, string>>;
  class?: string;
  "aria-label"?: string;
};

export function AccentPicker(props: AccentPickerProps) {
  const labels = useLabels("accentPicker");
  const [accent, setAccent] = useAccent();
  const label = (a: Accent) => props.labels?.[a] ?? labels()[a];
  return (
    <KRadioGroup
      data-slot="accent-picker"
      value={accent()}
      onChange={(v: string) => isAccent(v) && setAccent(v)}
      orientation="horizontal"
      aria-label={props["aria-label"] ?? labels().label}
      class={cn("flex flex-wrap items-start gap-3", props.class)}
    >
      <For each={props.accents ?? ACCENTS}>
        {(a) => (
          <KRadioGroup.Item value={a} class="group/accent flex cursor-pointer flex-col items-center gap-1.5 text-ui-sm text-muted-foreground data-checked:text-foreground">
            <KRadioGroup.ItemInput class="peer" aria-label={label(a)} />
            <KRadioGroup.ItemControl
              data-accent={a}
              class="relative grid size-7 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground ring-offset-2 ring-offset-background outline-none transition-[box-shadow] duration-quick after:absolute after:inset-0 after:rounded-full after:ring-1 after:ring-foreground/10 after:ring-inset peer-focus-key:after:focus-border data-checked:ring-2 data-checked:ring-foreground/30"
            >
              <KRadioGroup.ItemIndicator class="flex animate-pop [&_svg]:size-3.5">
                <CheckIcon weight="bold" />
              </KRadioGroup.ItemIndicator>
            </KRadioGroup.ItemControl>
            <Show when={props.showLabels}>
              <KRadioGroup.ItemLabel class="cursor-pointer">{label(a)}</KRadioGroup.ItemLabel>
            </Show>
          </KRadioGroup.Item>
        )}
      </For>
    </KRadioGroup>
  );
}
