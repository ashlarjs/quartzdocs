import type { JSX, ValidComponent } from "@solidjs/web";
import { Dynamic } from "@solidjs/web";
import { createEffect, createSignal, omit, onCleanup, onSettled } from "solid-js";
import { reducedMotion } from "../lib/motion";
import { cn } from "../lib/utils";

/*
 * One shared background that glides between items: to whichever item is hovered or focused, and
 * back to the selected one (`value`) when the pointer leaves. It works on any markup inside it,
 * not only HighlightItem: items are found by `itemSelector` (default `[data-highlight-item]`), so
 * it can wrap an existing list, menu, nav or tab row.
 *
 *   <Highlight value={page()} class="flex flex-col gap-0.5">
 *     <For each={pages}>{(p) => <HighlightItem value={p.id} as="a" href={p.href}>{p.title}</HighlightItem>}</For>
 *   </Highlight>
 *
 * The item under the highlight gets `data-highlighted`, for its text colour. Appearing from nothing,
 * the highlight fades in where it is needed instead of sliding from the last place; under reduced
 * motion it never slides.
 */

export type HighlightProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** The selected item's value; the highlight rests on it. Leave empty for hover only. */
  value?: string | null;
  /** Follow the pointer and keyboard focus. Default true. */
  hover?: boolean;
  /** Which descendants count as items. Default `[data-highlight-item]`. */
  itemSelector?: string;
  /** The attribute that holds an item's value. Default `data-value`. */
  valueAttribute?: string;
  /** Classes for the moving background: colour, radius, shadow. */
  highlightClass?: string;
  /** Called with the item the highlight moves to (its value), or null when it hides. */
  onHighlightChange?: (value: string | null) => void;
  as?: ValidComponent;
};

export function Highlight(props: HighlightProps) {
  const rest = omit(
    props,
    "value",
    "hover",
    "itemSelector",
    "valueAttribute",
    "highlightClass",
    "onHighlightChange",
    "as",
    "class",
    "children",
  );
  const selector = () => props.itemSelector ?? "[data-highlight-item]";
  const attr = () => props.valueAttribute ?? "data-value";
  const [box, setBox] = createSignal<{ x: number; y: number; w: number; h: number } | null>(null, { ownedWrite: true });
  const [visible, setVisible] = createSignal(false, { ownedWrite: true });
  const [instant, setInstant] = createSignal(true, { ownedWrite: true });
  let root!: HTMLElement;
  let current: HTMLElement | null = null;
  let hovered: HTMLElement | null = null;
  let observer: ResizeObserver | undefined;

  const usable = (el: Element | null): el is HTMLElement =>
    !!el && root.contains(el) && !el.hasAttribute("data-disabled") && el.getAttribute("aria-disabled") !== "true";

  const itemFor = (node: EventTarget | null) => {
    const el = (node as Element | null)?.closest?.(selector()) ?? null;
    return usable(el) ? el : null;
  };

  const selected = () => {
    const v = props.value;
    if (v == null || !root) return null;
    for (const el of root.querySelectorAll<HTMLElement>(selector())) if (el.getAttribute(attr()) === v && usable(el)) return el;
    return null;
  };

  const measure = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const o = root.getBoundingClientRect();
    return { x: r.left - o.left + root.scrollLeft - root.clientLeft, y: r.top - o.top + root.scrollTop - root.clientTop, w: r.width, h: r.height };
  };

  /** Moves the highlight to `el`, or hides it. */
  const show = (el: HTMLElement | null) => {
    if (el === current && el) {
      setBox(measure(el));
      return;
    }
    current?.removeAttribute("data-highlighted");
    const appearing = !current;
    current = el;
    if (observer) {
      observer.disconnect();
      observer.observe(root);
      if (el) observer.observe(el);
    }
    if (!el) {
      // Fade out where it is; the last box stays so nothing jumps.
      setVisible(false);
      props.onHighlightChange?.(null);
      return;
    }
    el.setAttribute("data-highlighted", "");
    // From nothing: jump into place with no slide, then fade in.
    setInstant(appearing || reducedMotion());
    setBox(measure(el));
    setVisible(true);
    if (appearing) requestAnimationFrame(() => setInstant(reducedMotion()));
    props.onHighlightChange?.(el.getAttribute(attr()));
  };

  const settle = () => show(hovered ?? selected());

  onSettled(() => {
    observer = new ResizeObserver(() => current && setBox(measure(current)));
    observer.observe(root);
    settle();
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    fonts?.ready.then(() => current && setBox(measure(current)));
  });
  onCleanup(() => observer?.disconnect());

  // Follow the selection when it changes.
  createEffect(
    () => props.value,
    () => {
      if (root) queueMicrotask(settle);
    },
  );

  const hoverOn = () => props.hover !== false;

  return (
    <Dynamic
      component={props.as ?? "div"}
      ref={(el: HTMLElement) => (root = el)}
      data-slot="highlight"
      class={cn("relative isolate", "[&_[data-highlight-item]]:relative", props.class)}
      onPointerOver={(e: PointerEvent) => {
        if (!hoverOn() || e.pointerType === "touch") return;
        const el = itemFor(e.target);
        if (el && el !== hovered) {
          hovered = el;
          show(el);
        }
      }}
      onPointerLeave={(e: PointerEvent) => {
        if (!hoverOn() || e.pointerType === "touch") return;
        hovered = null;
        settle();
      }}
      onFocusIn={(e: FocusEvent) => {
        if (!hoverOn()) return;
        const el = itemFor(e.target);
        // Only keyboard focus moves it; a click already moved it on hover.
        if (el && (e.target as HTMLElement).matches?.(":focus-visible")) {
          hovered = el;
          show(el);
        }
      }}
      onFocusOut={(e: FocusEvent) => {
        if (!hoverOn() || root.contains(e.relatedTarget as Node | null)) return;
        hovered = null;
        settle();
      }}
      {...rest}
    >
      <div
        aria-hidden="true"
        data-slot="highlight-indicator"
        data-visible={visible() ? "" : undefined}
        class={cn(
          "pointer-events-none absolute top-0 left-0 -z-10 rounded-lg bg-muted opacity-0 data-visible:opacity-100",
          instant()
            ? "transition-opacity duration-quick ease-ash"
            : "transition-[translate,width,height,opacity] duration-standard ease-ash",
          props.highlightClass,
        )}
        style={
          box()
            ? { translate: `${box()!.x}px ${box()!.y}px`, width: `${box()!.w}px`, height: `${box()!.h}px` }
            : undefined
        }
      />
      {props.children}
    </Dynamic>
  );
}

export type HighlightItemProps = JSX.HTMLAttributes<HTMLElement> & {
  /** Matched against Highlight's `value`. */
  value?: string;
  disabled?: boolean;
  as?: ValidComponent;
  [prop: string]: unknown;
};

/** An item the highlight can rest on. Any element with `data-highlight-item` works the same. */
export function HighlightItem(props: HighlightItemProps) {
  const rest = omit(props, "value", "disabled", "as", "class");
  return (
    <Dynamic
      component={props.as ?? "div"}
      data-highlight-item=""
      data-value={props.value}
      data-disabled={props.disabled ? "" : undefined}
      aria-disabled={props.disabled ? "true" : undefined}
      class={cn("transition-colors duration-quick ease-ash", props.class)}
      {...rest}
    />
  );
}
