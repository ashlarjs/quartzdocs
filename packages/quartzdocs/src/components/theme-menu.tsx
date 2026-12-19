// Header theme menu: AshlarUI's accent presets and light / dark / system. The accent is the one
// colour a reader picks; surfaces, text and lines stay the theme's own.

import { createSignal, onSettled } from "solid-js";
import { useDocsLabels } from "../locale.ts";
import { applyTheme, storedTheme, THEME_CHANGE_EVENT, type ThemeMode } from "../theme.ts";
import { AccentPicker, useAccent } from "../ui/components/accent-picker.tsx";
import { useLabels } from "../ui/components/locale-provider.tsx";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "../ui/components/popover.tsx";
import { SegmentedControl } from "../ui/components/segmented-control.tsx";
import { WithTooltip } from "../ui/components/tooltip.tsx";
import { AppearanceIcon, MonitorIcon, MoonIcon, SunIcon } from "../ui/icons/index.tsx";
import { iconLink } from "./theme-toggle.tsx";

export function ThemeMenu() {
  const [accent] = useAccent();
  const labels = useDocsLabels();
  // Accent names are AshlarUI's words, so they follow DocsLayout `messages`.
  const accents = useLabels("accentPicker");
  const [mode, setMode] = createSignal<ThemeMode>("system");
  // The trigger's tooltip would sit on top of the open panel.
  const [open, setOpen] = createSignal(false);
  onSettled(() => {
    const sync = () => setMode(storedTheme());
    sync();
    addEventListener(THEME_CHANGE_EVENT, sync);
    return () => removeEventListener(THEME_CHANGE_EVENT, sync);
  });

  return (
    <Popover
      align="end"
      sideOffset={10}
      onOpenChange={(next) => {
        setOpen(next);
        // The popover focuses its first control; start on the accent in use instead, so arrow
        // keys move from there.
        if (next)
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLInputElement>(
                  '[data-slot="popover-content"] [data-slot="accent-picker"] input:checked',
                )
                ?.focus({ preventScroll: true }),
            ),
          );
      }}
    >
      <PopoverTrigger
        as={WithTooltip}
        tip={labels().theme}
        tipDisabled={open()}
        class={iconLink}
        aria-label={`${labels().theme}: ${accents()[accent()]}`}
      >
        <AppearanceIcon class="size-4" />
      </PopoverTrigger>
      <PopoverContent class="w-[19rem] max-h-[calc(100svh-1rem)] gap-3 overflow-y-auto rounded-2xl p-3">
        <div class="flex items-center justify-between gap-2 px-0.5">
          <PopoverTitle>{labels().accent}</PopoverTitle>
          <span class="truncate text-ui-sm text-muted-foreground">{accents()[accent()]}</span>
        </div>
        <AccentPicker
          aria-label={labels().accent}
          class="justify-between gap-2 px-0.5 [&_.ring-offset-background]:ring-offset-popover"
        />
        <div class="flex items-center justify-between px-0.5 pt-1">
          <span class="font-medium">{labels().mode}</span>
          <SegmentedControl
            ariaLabel={labels().mode}
            size="sm"
            value={mode()}
            onChange={(m) => {
              setMode(m);
              applyTheme(m);
            }}
            options={[
              { value: "light", ariaLabel: labels().light, label: <SunIcon class="size-3.5" /> },
              { value: "dark", ariaLabel: labels().dark, label: <MoonIcon class="size-3.5" /> },
              {
                value: "system",
                ariaLabel: labels().system,
                label: <MonitorIcon class="size-3.5" />,
              },
            ]}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
