import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { cn } from "../lib/utils";

export type SeparatorProps = JSX.HTMLAttributes<HTMLDivElement> & {
  orientation?: "horizontal" | "vertical";
  /** Purely visual: hidden from assistive technology. On by default. */
  decorative?: boolean;
};

/** A hairline between groups of content. Horizontal by default. */
export function Separator(props: SeparatorProps) {
  const rest = omit(props, "class", "orientation", "decorative");
  const orientation = () => props.orientation ?? "horizontal";
  return (
    <div
      data-slot="separator"
      data-orientation={orientation()}
      role={props.decorative === false ? "separator" : "none"}
      aria-orientation={props.decorative === false ? orientation() : undefined}
      class={cn(
        "shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-px data-[orientation=vertical]:self-stretch",
        props.class,
      )}
      {...rest}
    />
  );
}
