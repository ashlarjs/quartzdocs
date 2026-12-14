// Header theme menu: AshlarUI's palettes (the original first) with a silk preview of the one under
// the pointer, and light / dark / system. Replaces the accent popover of AshlarUI's old site
// header (apps/docs/components/site/accent-menu.tsx); the palettes bring their own accent.

import { createMemo, createSignal, onSettled } from "solid-js";
import { palettes } from "../palettes.ts";
import {
  applyPalette,
  applyTheme,
  storedTheme,
  THEME_CHANGE_EVENT,
  type ThemeMode,
} from "../theme.ts";
import type { PaletteId } from "../types.ts";
import { PalettePicker, usePalette } from "../ui/components/palette-picker.tsx";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "../ui/components/popover.tsx";
import { SegmentedControl } from "../ui/components/segmented-control.tsx";
import { AppearanceIcon, MonitorIcon, MoonIcon, SunIcon } from "../ui/icons/index.tsx";
import { iconLink } from "./theme-toggle.tsx";

function PalettePreview(props: { id: PaletteId }) {
  const palette = createMemo(() => palettes.find((p) => p.id === props.id) ?? palettes[0]!);
  const words = () => {
    const [first, ...rest] = palette().name.split(" ");
    return [first, rest.join(" ")] as const;
  };
  return (
    <div
      aria-hidden="true"
      data-palette={palette().id}
      class="bg-silk flex h-32 flex-col justify-between overflow-hidden rounded-xl p-4 text-(--palette-4)"
    >
      <span class="font-mono text-[0.5625rem] tracking-[0.2em] uppercase opacity-70">
        {palette().collection}
      </span>
      <div class="flex flex-col gap-1">
        <span class="font-serif text-[1.75rem] leading-[0.95] tracking-[-0.02em]">
          {words()[0]} <em class="italic">{words()[1]}</em>
        </span>
        <span class="max-w-[24ch] text-ui-xs opacity-80">{palette().line}</span>
      </div>
    </div>
  );
}

export function ThemeMenu() {
  const [palette] = usePalette();
  const [hover, setHover] = createSignal<PaletteId>();
  const [mode, setMode] = createSignal<ThemeMode>("system");
  onSettled(() => {
    const sync = () => setMode(storedTheme());
    sync();
    addEventListener(THEME_CHANGE_EVENT, sync);
    return () => removeEventListener(THEME_CHANGE_EVENT, sync);
  });
  const shown = () => hover() ?? palette();
  const name = (id: PaletteId) => palettes.find((p) => p.id === id)?.name ?? id;

  return (
    <Popover
      align="end"
      sideOffset={10}
      onOpenChange={(open) => {
        setHover(undefined);
        // The popover focuses its first control; start on the palette in use instead, so
        // arrow keys move from there and the preview shows it.
        if (open)
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLInputElement>(
                  '[data-slot="popover-content"] [data-slot="palette-picker"] input:checked',
                )
                ?.focus({ preventScroll: true }),
            ),
          );
      }}
    >
      <PopoverTrigger class={iconLink} aria-label={`Theme: ${name(palette())}`}>
        <AppearanceIcon class="size-4" />
      </PopoverTrigger>
      <PopoverContent class="w-[19rem] max-h-[calc(100svh-1rem)] gap-3 overflow-y-auto rounded-2xl p-3">
        <PalettePreview id={shown()} />
        <div class="flex items-center justify-between gap-2 px-0.5">
          <PopoverTitle>Palette</PopoverTitle>
          <span class="truncate text-ui-sm text-muted-foreground">{name(shown())}</span>
        </div>
        <PalettePicker
          swatch="tile"
          onPreview={setHover}
          onChange={applyPalette}
          class="[--palette-picker-surface:var(--popover)]"
        />
        <div class="flex items-center justify-between px-0.5 pt-1">
          <span class="font-medium">Mode</span>
          <SegmentedControl
            ariaLabel="Mode"
            size="sm"
            value={mode()}
            onChange={(m) => {
              setMode(m);
              applyTheme(m);
            }}
            options={[
              { value: "light", ariaLabel: "Light", label: <SunIcon class="size-3.5" /> },
              { value: "dark", ariaLabel: "Dark", label: <MoonIcon class="size-3.5" /> },
              { value: "system", ariaLabel: "System", label: <MonitorIcon class="size-3.5" /> },
            ]}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
