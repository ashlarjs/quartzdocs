import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, onSettled, untrack } from "solid-js";
import { cva } from "class-variance-authority";
import { useControlSize, type ControlSize } from "../core/control-size";
import { cn } from "../lib/utils";
import { createIndicatorMotion, SPRING_TABS, syncIndicatorClips } from "../lib/motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

/*
 * Pick one of a few options in place: billing cycle, chart type, light / dark, date range.
 * A flat grey well with a raised thumb that springs between segments. It is a radio group
 * because it changes a value rather than switching panels (use Tabs for panels).
 *
 *   <SegmentedControl
 *     ariaLabel="Billing cycle"
 *     value={cycle()}
 *     onChange={setCycle}
 *     options={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]}
 *   />
 *
 * Outer heights match Button (xs 24, sm 28, default 32, lg 36). The track is a frame on the control
 * radius, so the thumb stays concentric with it.
 */

export interface SegmentOption<V extends string> {
  value: V;
  label: JSX.Element;
  /** Colours the selected segment for values that carry meaning (e.g. long / short). */
  tone?: "success" | "destructive";
  disabled?: boolean;
  /** Accessible name when the label is only an icon. */
  ariaLabel?: string;
}

export interface SegmentedControlProps<V extends string> {
  value: V;
  options: readonly SegmentOption<V>[];
  onChange: (value: V) => void;
  ariaLabel: string;
  size?: ControlSize;
  /** Stretch equal-width segments across the container (forms). */
  block?: boolean;
  /** Rounded full pill track and thumb (HeroUI-style). Default true. */
  pill?: boolean;
  /** Clicking the selected segment clears it (onChange receives ""). */
  allowDeselect?: boolean;
  class?: string;
}

const track = cva("relative isolate max-w-full items-center gap-0.5 overflow-x-auto bg-well scrollbar-none dark:bg-fill-hover", {
  variants: {
    size: {
      xs: "frame-control-sm frame-p-0.5",
      sm: "frame-control-md frame-p-1",
      default: "frame-control frame-p-1",
      lg: "frame-control frame-p-1",
    },
  },
});

const item = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-inner font-medium whitespace-nowrap outline-none select-none transition-[color,transform] duration-instant focus-key:focus-border motion-safe:active:scale-[0.97] disabled:pointer-events-none disabled:opacity-64 [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      size: {
        xs: "h-5 px-2 text-ui-xs [&_svg]:size-3",
        sm: "h-5 px-2.5 text-ui-sm",
        default: "h-6 px-3 text-ui",
        lg: "h-7 px-3.5 text-ui-lg [&_svg]:size-4",
      },
    },
  },
);

const THUMB = {
  neutral: "bg-foreground",
  success: "bg-success-subtle",
  destructive: "bg-destructive-subtle",
} as const;

const ACTIVE_TEXT = {
  neutral: "text-background",
  success: "text-success-text",
  destructive: "text-destructive-text",
} as const;

export function SegmentedControl<V extends string>(props: SegmentedControlProps<V>) {
  let root!: HTMLDivElement;
  let thumb!: HTMLSpanElement;
  const buttons: HTMLButtonElement[] = [];
  const move = createIndicatorMotion(SPRING_TABS, () => syncIndicatorClips(root, thumb));

  const size = useControlSize(() => props.size);
  const pill = () => props.pill ?? true;
  // Read `options` once per change, in an owned computation. An inline options array with JSX labels
  // compiles to a getter that builds new elements on every read; reading it from effect callbacks,
  // ResizeObserver or event handlers would create components with no owner.
  const options = createMemo(() => props.options);
  const index = createMemo(() => options().findIndex((o) => o.value === props.value));
  const tone = () => options()[index()]?.tone ?? "neutral";

  /** Moves the thumb to segment `i`; the effect passes the index it tracked, layout callbacks read it now. */
  function place(animated: boolean, i = untrack(index)) {
    const b = buttons[i];
    if (thumb) move(thumb, b ? { x: b.offsetLeft, y: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight } : null, animated);
  }

  // Until the thumb has measured its segment (it can't before hydration), the selected segment
  // paints the thumb's look itself, so the page never shows the control with nothing selected.
  const [ready, setReady] = createSignal(false, { ownedWrite: true });

  onSettled(() => {
    place(false);
    setReady(true);
    // Layout shifts (resize, fonts, container width) snap rather than spring.
    const ro = new ResizeObserver(() => place(false));
    ro.observe(root);
    buttons.forEach((b) => b && ro.observe(b));
    return () => ro.disconnect();
  });

  createEffect(index, (i) => {
    place(true, i);
  });

  function select(i: number) {
    const opt = options()[i];
    if (!opt || opt.disabled) return;
    if (opt.value === props.value) {
      if (props.allowDeselect) props.onChange("" as V);
      return;
    }
    props.onChange(opt.value);
  }

  function onKeyDown(e: KeyboardEvent) {
    const n = options().length;
    const from = Math.max(index(), 0);
    const rtl = getComputedStyle(root).direction === "rtl";
    const previous = e.key === (rtl ? "ArrowRight" : "ArrowLeft") || e.key === "ArrowUp";
    const next = e.key === (rtl ? "ArrowLeft" : "ArrowRight") || e.key === "ArrowDown";
    let to = -1;
    if (next) to = (from + 1) % n;
    else if (previous) to = (from - 1 + n) % n;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = n - 1;
    if (to < 0) return;
    e.preventDefault();
    const step = previous || e.key === "End" ? -1 : 1;
    for (let k = 0; k < n && options()[to]?.disabled; k++) to = (to + step + n) % n;
    select(to);
    buttons[to]?.focus();
  }

  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={props.ariaLabel}
      data-slot="segmented-control"
      data-size={size()}
      onKeyDown={onKeyDown}
      class={cn(track({ size: size() }), pill() && "rounded-full", props.block ? "flex w-full" : "inline-flex w-fit", props.class)}
    >
      <span
        ref={thumb}
        data-slot="segmented-control-indicator"
        aria-hidden="true"
        class={cn(
          "pointer-events-none absolute top-0 left-0 -z-10 opacity-0",
          pill() ? "rounded-full" : "rounded-inner",
          THUMB[tone()],
        )}
      />
      <For each={options()}>
        {(opt, i) => {
          const on = () => opt.value === props.value;
          return (
            // An icon segment names itself in a tooltip as well as to screen readers.
            <Tooltip disabled={!opt.ariaLabel}>
              <TooltipTrigger
                as="button"
                ref={(el) => {
                  buttons[i()] = el;
                  queueMicrotask(() => {
                    const mask = el.querySelector<HTMLElement>("[data-indicator-mask]");
                    if (!mask) return;
                    mask.replaceChildren(
                      ...Array.from(el.childNodes)
                        .filter((n) => n !== mask)
                        .map((n) => n.cloneNode(true)),
                    );
                    syncIndicatorClips(root, thumb);
                  });
                }}
                type="button"
                role="radio"
                data-slot="segmented-control-item"
                aria-checked={on() ? "true" : "false"}
                aria-label={opt.ariaLabel}
                tabindex={on() || (index() < 0 && i() === 0) ? 0 : -1}
                disabled={opt.disabled}
                onClick={() => select(i())}
                class={cn(
                  item({ size: size() }),
                  pill() && "rounded-full",
                  props.block && "min-w-0 flex-1",
                  "text-muted-foreground hover:text-foreground",
                  !ready() && on() && [THUMB[opt.tone ?? "neutral"], ACTIVE_TEXT[opt.tone ?? "neutral"]],
                )}
              >
                {opt.label}
                <span
                  data-indicator-mask=""
                  aria-hidden="true"
                  inert
                  class={cn(
                    "pointer-events-none absolute inset-0 inline-flex items-center justify-center [&_svg]:size-3.5 [&_svg]:shrink-0",
                    ACTIVE_TEXT[opt.tone ?? "neutral"],
                  )}
                  style={{ gap: "inherit", padding: "inherit", "clip-path": "inset(0 100% 0 0)" }}
                />
              </TooltipTrigger>
              <TooltipContent>{opt.ariaLabel}</TooltipContent>
            </Tooltip>
          );
        }}
      </For>
    </div>
  );
}
