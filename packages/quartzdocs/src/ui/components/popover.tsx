import { Popover as KPopover } from "@kobalte/core/popover";
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { XIcon } from "../icons";
import { createOverlayState } from "../lib/presence";
import { HoverOpenContext, createHoverOpen, useHoverPopup, withHoverTrigger, type HoverOpenProps } from "../lib/hover-open";
import { PopupGlide } from "../lib/glide";
import { popupMotion } from "../lib/motion";
import { cn, type KobalteAttrs } from "../lib/utils";
import { useLabels } from "./locale-provider";

type Side = "top" | "bottom" | "left" | "right";
type Align = "start" | "center" | "end";

export type PopoverProps = {
  children: JSX.Element;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Where it opens; flips when the other side has more room. Default "bottom". */
  side?: Side;
  /** Which edges of popover and trigger line up. Default "center". */
  align?: Align;
  /** Gap between trigger and popover in px. Default 8. */
  sideOffset?: number;
  /** Shift along the aligned edge in px. Default 0. */
  alignOffset?: number;
  /** Trap focus and block the page while open. Default false. */
  modal?: boolean;
} & HoverOpenProps;

/** Root. Placement lives here because the primitive positions from the root. */
export function Popover(props: PopoverProps) {
  const placement = () => {
    const side = props.side ?? "bottom";
    const align = props.align ?? "center";
    return (align === "center" ? side : `${side}-${align}`) as "bottom";
  };
  const state = createOverlayState(props);
  const hover = createHoverOpen(props, state.open, state.setOpen);
  return (
    <HoverOpenContext value={hover}>
      <KPopover
        open={state.open()}
        onOpenChange={hover.setOpen}
        forceMount={state.forceMount()}
        placement={placement()}
        gutter={props.sideOffset ?? 8}
        shift={props.alignOffset ?? 0}
        overflowPadding={8}
        modal={props.modal ?? false}
        // Close parts take their name from their text, not a generic "Dismiss".
        translations={{ dismiss: "" }}
      >
        {props.children}
      </KPopover>
    </HoverOpenContext>
  );
}

export const PopoverTrigger = withHoverTrigger(KPopover.Trigger);
export const PopoverAnchor = KPopover.Anchor;

/**
 * Non-modal popups get no focus trap, so the primitive moves focus neither in nor back.
 * Do both here: on open focus the first control (else the popup); on close, if focus is
 * still inside, return it to the trigger. A press outside keeps focus where it landed.
 */
export function focusFirstIn(el: HTMLElement) {
  let trigger: HTMLElement | null = null;
  requestAnimationFrame(() => {
    // Look the trigger up while open: it drops aria-controls once closed.
    trigger = document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(el.id)}"]`);
    if (el.contains(document.activeElement)) return;
    const first = el.querySelector<HTMLElement>(
      "[autofocus], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])",
    );
    (first ?? el).focus({ preventScroll: true });
  });
  const watch = new MutationObserver(() => {
    if (!el.hasAttribute("data-closed")) return;
    watch.disconnect();
    if (!el.contains(document.activeElement)) return;
    trigger?.focus({ preventScroll: true });
  });
  watch.observe(el, { attributes: true, attributeFilter: ["data-closed"] });
}

export function PopoverContent(
  props: KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>> & {
    /** Runs as focus returns on close; `preventDefault()` keeps focus where it is. */
    onCloseAutoFocus?: (event: Event) => void;
  },
) {
  const rest = omit(props, "class", "children", "onPointerEnter", "onPointerLeave", "onCloseAutoFocus", "onFocusOut");
  const hover = useHoverPopup(props);
  return (
    <KPopover.Portal>
      <KPopover.Content
        // Runs on every open, when the popup element is created. A hover-open popup leaves focus
        // where it was (the user may be typing elsewhere); a press pins it and focus stays on the trigger.
        ref={(el: HTMLElement) => !hover.byHover() && focusFirstIn(el)}
        tabindex={-1}
        data-slot="popover-content"
        class={cn(
          "relative z-50 flex w-64 max-w-[calc(100vw-1rem)] origin-(--kb-popover-content-transform-origin) flex-col gap-2.5 frame-overlay frame-inset-2 border border-border surface-overlay shadow-surface p-3 text-ui text-popover-foreground outline-none",
          popupMotion,
          props.class,
        )}
        onPointerEnter={hover.onPointerEnter}
        onPointerLeave={hover.onPointerLeave}
        onCloseAutoFocus={hover.onCloseAutoFocus}
        onFocusOut={hover.onFocusOut}
        {...rest}
      >
        <PopupGlide />
        {props.children}
      </KPopover.Content>
    </KPopover.Portal>
  );
}

export function PopoverHeader(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="popover-header" class={cn("flex flex-col gap-1", props.class)} {...rest} />;
}

export function PopoverTitle(props: KobalteAttrs<JSX.HTMLAttributes<HTMLHeadingElement>>) {
  const rest = omit(props, "class");
  return <KPopover.Title data-slot="popover-title" class={cn("text-ui leading-snug font-semibold text-balance icon-bold", props.class)} {...rest} />;
}

export function PopoverDescription(props: KobalteAttrs<JSX.HTMLAttributes<HTMLParagraphElement>>) {
  const rest = omit(props, "class");
  return <KPopover.Description data-slot="popover-description" class={cn("text-ui leading-snug text-muted-foreground", props.class)} {...rest} />;
}

export function PopoverFooter(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="popover-footer" class={cn("flex items-center justify-end gap-2", props.class)} {...rest} />;
}

/** Plain close part; pass `as={Button}` to turn a Button into a close control. */
export const PopoverClose = KPopover.CloseButton;

/** Round × button pinned to the popover's top-right corner. */
export function PopoverCloseButton(props: KobalteAttrs<JSX.ButtonHTMLAttributes<HTMLButtonElement>>) {
  const labels = useLabels("popover");
  const rest = omit(props, "class", "aria-label");
  return (
    <KPopover.CloseButton
      data-slot="popover-close-button"
      aria-label={(props["aria-label"] as string | undefined) ?? labels().close}
      class={cn(
        "absolute end-2 top-2 inline-flex size-6 cursor-pointer items-center justify-center rounded-inner-or-xs text-muted-foreground transition-colors duration-instant outline-none hover:bg-secondary hover:text-foreground focus-key:focus-border",
        props.class,
      )}
      {...rest}
    >
      <XIcon size={14} />
    </KPopover.CloseButton>
  );
}
