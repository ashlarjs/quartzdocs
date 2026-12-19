import type { JSX } from "@solidjs/web";
import { createMemo, Show, omit } from "solid-js";
import { cva } from "class-variance-authority";
import { SearchIcon } from "../icons";
import { cn } from "../lib/utils";
import { Kbd } from "./kbd";
import { useLabels } from "./locale-provider";
import { WithTooltip } from "./tooltip";

/*
 * A field-shaped button that opens search. The application owns the dialog and the shortcut.
 * Square icon button on phones; from `sm` up, a 256px field with its label and key cap.
 */
export const searchButtonVariants = cva(
  "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center gap-2 frame-control frame-inset-2 bg-background text-ui text-muted-foreground shadow-well outline-none transition-colors duration-instant hover:bg-secondary hover:text-foreground active:bg-fill-active focus-key:focus-border disabled:pointer-events-none disabled:opacity-64 sm:w-64 sm:justify-start sm:px-2.5 [&_[data-slot=kbd]]:rounded-inner-or-2xs",
);

export type SearchButtonProps = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** Visible text and accessible name. Default "Search" from the locale. */
  label?: string;
  /** Key cap at the end. Default "⌘K"; pass `null` to hide it. */
  shortcut?: JSX.Element;
  /** A tooltip, for when the button is shown as an icon only. */
  tooltip?: JSX.Element;
};

/** Opens search; the application owns its dialog and keyboard shortcut. */
export function SearchButton(props: SearchButtonProps) {
  const labels = useLabels("searchButton");
  const rest = omit(props, "class", "label", "shortcut", "tooltip");
  const name = () => props.label ?? labels().searchPlaceholder;
  const shortcut = createMemo(() => ("shortcut" in props ? props.shortcut : "⌘K"));
  return (
    <WithTooltip tip={props.tooltip} type="button" data-slot="search-button" aria-label={name()} class={cn(searchButtonVariants(), props.class)} {...rest}>
      <SearchIcon class="size-4 shrink-0" />
      <span aria-hidden="true" class="hidden min-w-0 flex-1 truncate text-start sm:block">
        {name()}
      </span>
      <Show when={shortcut()}>
        <span aria-hidden="true" class="hidden sm:block">
          <Kbd size="sm">{shortcut()}</Kbd>
        </span>
      </Show>
    </WithTooltip>
  );
}
