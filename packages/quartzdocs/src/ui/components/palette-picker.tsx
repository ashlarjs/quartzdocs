import { RadioGroup as KRadioGroup } from "@kobalte/core/radio-group";
import { For, Show, createSignal, onSettled } from "solid-js";
import { CheckIcon } from "../icons";
import { cn } from "../lib/utils";

/*
 * Palette picker: switches the whole theme between the palettes the tokens define
 * (`theme-palettes.css`) by setting `data-palette` on <html>, and remembers the pick in
 * localStorage["palette"]. "original" is the default theme and has no attribute. Each swatch
 * carries its own `data-palette`, so it is painted with that palette's stops (bg-silk).
 * A palette brings its own accent; a data-accent set beside it still wins.
 *
 *   <PalettePicker />                              ← self-contained
 *   const [palette, setPalette] = usePalette()     ← your own control
 */
export const PALETTES = [
  "original",
  "wonder-horizon",
  "keynote-solar",
  "velvet-eclipse",
  "aurora-slate",
  "opera-rose",
  "kyoto-dusk",
  "glacier-violet",
  "copper-mirage",
  "emerald-nocturne",
  "titanium-mist",
] as const;
export type Palette = (typeof PALETTES)[number];

export const PALETTE_LABELS: Record<Palette, string> = {
  original: "AshlarUI Original",
  "wonder-horizon": "Wonder Horizon",
  "keynote-solar": "Keynote Solar",
  "velvet-eclipse": "Velvet Eclipse",
  "aurora-slate": "Aurora Slate",
  "opera-rose": "Opera Rose",
  "kyoto-dusk": "Kyoto Dusk",
  "glacier-violet": "Glacier Violet",
  "copper-mirage": "Copper Mirage",
  "emerald-nocturne": "Emerald Nocturne",
  "titanium-mist": "Titanium Mist",
};

const STORAGE_KEY = "palette";
/** Same-tab broadcast, shared with the accent picker (storage events only reach other tabs). */
export const PALETTE_CHANGE_EVENT = "ashlar-theme-change";

export const isPalette = (v: unknown): v is Palette =>
  typeof v === "string" && (PALETTES as readonly string[]).includes(v);

/**
 * Runs before paint (inline it in <head>), so the page never flashes the default theme.
 * `fallback` is the app's own palette, used until the reader picks one.
 */
export function paletteScript(fallback: Palette = "original") {
  return `(function(){try{var p=localStorage.getItem("${STORAGE_KEY}")||${JSON.stringify(fallback)};if(${JSON.stringify(PALETTES)}.indexOf(p)>0)document.documentElement.dataset.palette=p;}catch(_){}})()`;
}

export function readPalette(): Palette {
  const attr = document.documentElement.getAttribute("data-palette");
  return isPalette(attr) ? attr : "original";
}

export function applyPalette(palette: Palette) {
  const root = document.documentElement;
  if (palette === "original") root.removeAttribute("data-palette");
  else root.setAttribute("data-palette", palette);
  try {
    localStorage.setItem(STORAGE_KEY, palette);
  } catch {
    // Storage can be unavailable (private mode, sandboxed iframes).
  }
  window.dispatchEvent(new Event(PALETTE_CHANGE_EVENT));
}

/** The current palette and a setter. Follows changes made anywhere on the page. */
export function usePalette(): [() => Palette, (palette: Palette) => void] {
  const [palette, setState] = createSignal<Palette>("original");
  onSettled(() => {
    const sync = () => setState(readPalette());
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] });
    window.addEventListener(PALETTE_CHANGE_EVENT, sync);
    return () => {
      mo.disconnect();
      window.removeEventListener(PALETTE_CHANGE_EVENT, sync);
    };
  });
  const set = (next: Palette) => {
    setState(next);
    applyPalette(next);
  };
  return [palette, set];
}

export type PalettePickerProps = {
  /** Palettes to offer, in order. Default all, the original first. */
  palettes?: readonly Palette[];
  /** "dot": round swatches in a row. "tile": a six-column grid of silk tiles, the original two wide. */
  swatch?: "dot" | "tile";
  /** Show the name under each dot. */
  showLabels?: boolean;
  /** Names of the palettes, e.g. translated. */
  labels?: Partial<Record<Palette, string>>;
  /** Called with the palette under the pointer or focus, and with undefined when it leaves. */
  onPreview?: (palette?: Palette) => void;
  /** Swap the page's palette yourself (e.g. with a view transition); default sets it at once. */
  onChange?: (palette: Palette) => void;
  class?: string;
  "aria-label"?: string;
};

export function PalettePicker(props: PalettePickerProps) {
  const [palette, setPalette] = usePalette();
  const label = (p: Palette) => props.labels?.[p] ?? PALETTE_LABELS[p];
  const tile = () => props.swatch === "tile";
  return (
    <KRadioGroup
      data-slot="palette-picker"
      value={palette()}
      onChange={(v: string) => {
        if (!isPalette(v)) return;
        if (props.onChange) props.onChange(v);
        else setPalette(v);
      }}
      orientation="horizontal"
      aria-label={props["aria-label"] ?? "Palette"}
      onPointerLeave={() => props.onPreview?.()}
      // The gap around the checked swatch matches the surface behind it: set
      // --palette-picker-surface to var(--popover) inside a popover.
      class={cn(
        "[--palette-picker-surface:var(--background)]",
        tile() ? "grid grid-cols-6 gap-1.5" : "flex flex-wrap items-start gap-3",
        props.class,
      )}
    >
      <For each={props.palettes ?? PALETTES}>
        {(p) => (
          <KRadioGroup.Item
            value={p}
            onPointerEnter={(e: PointerEvent) => e.pointerType === "mouse" && props.onPreview?.(p)}
            onFocusIn={() => props.onPreview?.(p)}
            onFocusOut={() => props.onPreview?.()}
            class={cn(
              "group/palette flex cursor-pointer flex-col items-center gap-1.5 text-ui-sm text-muted-foreground data-checked:text-foreground",
              tile() && p === "original" && "col-span-2",
            )}
          >
            <KRadioGroup.ItemInput class="peer" aria-label={label(p)} />
            <KRadioGroup.ItemControl
              data-palette={p}
              title={tile() ? label(p) : undefined}
              class={cn(
                "bg-silk relative grid cursor-pointer place-items-center outline-none transition-[box-shadow,transform] duration-quick after:absolute after:inset-0 after:ring-1 after:ring-foreground/10 after:ring-inset peer-focus-key:after:focus-border data-checked:ring-2 data-checked:ring-foreground/60 data-checked:ring-offset-2 data-checked:ring-offset-(--palette-picker-surface)",
                tile()
                  ? "h-10 w-full rounded-lg after:rounded-lg motion-safe:hover:-translate-y-px"
                  : "size-7 rounded-full after:rounded-full",
              )}
            >
              <KRadioGroup.ItemIndicator class="grid size-4.5 animate-pop place-items-center rounded-full bg-(--palette-4) text-(--palette-1) [&_svg]:size-3">
                <CheckIcon weight="bold" />
              </KRadioGroup.ItemIndicator>
            </KRadioGroup.ItemControl>
            <Show when={props.showLabels && !tile()}>
              <KRadioGroup.ItemLabel class="cursor-pointer">{label(p)}</KRadioGroup.ItemLabel>
            </Show>
          </KRadioGroup.Item>
        )}
      </For>
    </KRadioGroup>
  );
}
