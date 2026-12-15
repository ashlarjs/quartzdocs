import { Tooltip as KTooltip } from "@kobalte/core/tooltip";
import type { JSX } from "@solidjs/web";
import { createContext, omit, useContext } from "solid-js";
import { Kbd, type KbdProps } from "./kbd";
import { createOverlayState } from "../lib/presence";
import { tooltipMotion } from "../lib/motion";
import { cn, type KobalteAttrs } from "../lib/utils";

export type TooltipProps = {
  children: JSX.Element;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Delay before opening, in ms. Default 300. Moving between tooltips skips it. */
  delay?: number;
  closeDelay?: number;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  /** Gap between trigger and tooltip in px. Default 8. */
  sideOffset?: number;
  disabled?: boolean;
};

const TooltipDelayContext = createContext<number | null>(null);

/** Sets the open delay for every tooltip inside it. Moving from one open tooltip to the next skips the delay. */
export function TooltipProvider(props: { delay?: number; children: JSX.Element }) {
  return <TooltipDelayContext value={props.delay ?? 300}>{props.children}</TooltipDelayContext>;
}

export function Tooltip(props: TooltipProps) {
  const shared = useContext(TooltipDelayContext);
  const placement = () => {
    const side = props.side ?? "top";
    const align = props.align ?? "center";
    return (align === "center" ? side : `${side}-${align}`) as "top";
  };
  const state = createOverlayState(props);
  return (
    <KTooltip
      open={state.open()}
      onOpenChange={state.setOpen}
      forceMount={state.forceMount()}
      openDelay={props.delay ?? shared ?? 300}
      closeDelay={props.closeDelay ?? 0}
      placement={placement()}
      gutter={props.sideOffset ?? 8}
      disabled={props.disabled}
    >
      {props.children}
    </KTooltip>
  );
}

export const TooltipTrigger = KTooltip.Trigger;

export function TooltipContent(props: KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>>) {
  const rest = omit(props, "class", "children");
  return (
    <KTooltip.Portal>
      <KTooltip.Content
        data-slot="tooltip-content"
        class={cn(
          "z-50 flex origin-(--kb-tooltip-content-transform-origin) items-center gap-1.5 frame-md frame-inset-1 border border-border bg-popover text-popover-foreground shadow-surface px-2 py-1 text-ui-sm text-popover-foreground",
          tooltipMotion,
          props.class,
        )}
        {...rest}
      >
        {props.children}
      </KTooltip.Content>
    </KTooltip.Portal>
  );
}

/** A key inside a tooltip: a `Kbd` on the tooltip's own fill. */
export function TooltipKbd(props: KbdProps) {
  const rest = omit(props, "class");
  return <Kbd data-slot="tooltip-kbd" size="sm" class={cn("-me-1 rounded-inner-or-xs bg-muted px-1.5 font-mono", props.class)} {...rest} />;
}
