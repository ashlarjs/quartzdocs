import { Tooltip as KTooltip } from "@kobalte/core/tooltip";
import { dynamic, type JSX } from "@solidjs/web";
import { Show, createContext, createEffect, omit, untrack, useContext, type Component } from "solid-js";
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
// True inside a <Tooltip>, so a control rendered as its trigger does not add a tooltip of its own.
const InTooltipContext = createContext(false);

/** Whether this is rendered inside a Tooltip (as its trigger, usually). */
export const useInTooltip = () => useContext(InTooltipContext);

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
  // `disabled` only stops the next open; a tooltip already showing (hovered just before a click that
  // opens a menu, say) would stay on top of what opened. Close it too.
  createEffect(
    () => !!props.disabled && state.open(),
    (close) => {
      if (close) state.setOpen(false);
    },
  );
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
      <InTooltipContext value={true}>{props.children}</InTooltipContext>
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
          "z-50 flex origin-(--kb-tooltip-content-transform-origin) items-center gap-1.5 frame-md frame-inset-1 bg-popover text-popover-foreground shadow-surface px-2 py-1 text-ui-sm text-popover-foreground",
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

export type WithTooltipProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> &
  Record<string, unknown> & {
    /** The tooltip text. Empty or `false` renders the element bare, with no tooltip. */
    tip?: JSX.Element | false;
    tipSide?: TooltipProps["side"];
    /** Keep the trigger but hide the tooltip, e.g. while the control shows its label. Toggling this, unlike `tip`, never remounts the element. */
    tipDisabled?: boolean;
    /** Delay before the tooltip opens, in ms. Default 1000, longer than a placed Tooltip, so a pointer passing over a row of icons does not set them off. A TooltipProvider's delay wins over the default. */
    tipDelay?: number;
    /** The element to render. Default `button`. */
    as?: string | Component<any>;
  };

/** Open delay for the automatic tooltips on icon controls, in ms. */
const ICON_TIP_DELAY = 1000;

type Props = Record<string, unknown>;
const run = (fn: unknown, arg: unknown) => {
  if (typeof fn === "function") fn(arg);
  else if (Array.isArray(fn)) for (const f of fn) run(f, arg);
};
/** Both sides' event handlers and refs, each called in turn, for keys the two share. */
function chained(a: Props, b: Props) {
  const out: Props = {};
  for (const key of Object.keys(b)) {
    if (key !== "ref" && !/^on[A-Z]/.test(key)) continue;
    if (a[key] === undefined) continue;
    out[key] = (arg: unknown) => {
      run(a[key], arg);
      run(b[key], arg);
    };
  }
  return out;
}

/**
 * One control that shows `tip` on hover and keyboard focus: a `<button>` (or `as`) that becomes the
 * tooltip's trigger. Without a tip it renders the bare element, so a component can pass a label that
 * is sometimes empty. It also composes into another trigger: `<KMenu.Trigger as={WithTooltip} tip="More">`.
 *
 * The tooltip trigger gets no props of ours: it renders our element through `as`, and the two sets
 * of props (ours and the tooltip's) meet in our own JSX, with shared handlers and refs chained.
 */
export function WithTooltip(props: WithTooltipProps) {
  const rest = omit(props, "tip", "tipSide", "tipDisabled", "tipDelay", "as") as Props;
  const shared = useContext(TooltipDelayContext);
  const Tag = dynamic(() => (props.as ?? "button") as string);
  const Trigger = (own: Props) => <Tag {...rest} {...own} {...chained(rest, own)} />;
  // Kobalte reads placement once, as the tooltip mounts; read it here once, on purpose.
  const side = untrack(() => props.tipSide);
  return (
    <Show when={props.tip} fallback={<Tag {...rest} />}>
      {(tip) => (
        <Tooltip side={side} disabled={props.tipDisabled} delay={props.tipDelay ?? shared ?? ICON_TIP_DELAY}>
          <TooltipTrigger as={Trigger} />
          <TooltipContent>{tip()}</TooltipContent>
        </Tooltip>
      )}
    </Show>
  );
}
