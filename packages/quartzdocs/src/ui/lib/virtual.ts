import { createMemo, createSignal, flush, onSettled } from "solid-js";
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
  observeWindowOffset,
  observeWindowRect,
  windowScroll,
  type VirtualItem,
  type VirtualizerOptions,
} from "@tanstack/virtual-core";

export type { VirtualItem };
export { defaultRangeExtractor } from "@tanstack/virtual-core";

export type ElementVirtualizerOptions = Omit<
  VirtualizerOptions<HTMLElement, HTMLElement>,
  "observeElementRect" | "observeElementOffset" | "scrollToFn" | "getScrollElement"
> & {
  /** The element that scrolls, or `window` for a list in the page's own scroll. */
  getScrollElement: () => HTMLElement | Window | null | undefined;
};

// One virtualizer for either kind of scroller: virtual-core picks its observers once, but the
// scroll element is only known once the list mounts.
type Scroller = HTMLElement;
const isWindow = (el: unknown): el is Window => typeof window !== "undefined" && el === window;
const observeRect: VirtualizerOptions<Scroller, HTMLElement>["observeElementRect"] = (instance, cb) =>
  isWindow(instance.scrollElement)
    ? observeWindowRect(instance as unknown as Virtualizer<Window, HTMLElement>, cb)
    : observeElementRect(instance, cb);
const observeOffset: VirtualizerOptions<Scroller, HTMLElement>["observeElementOffset"] = (instance, cb) =>
  isWindow(instance.scrollElement)
    ? observeWindowOffset(instance as unknown as Virtualizer<Window, HTMLElement>, cb)
    : observeElementOffset(instance, cb);
const scrollTo: VirtualizerOptions<Scroller, HTMLElement>["scrollToFn"] = (offset, options, instance) =>
  isWindow(instance.scrollElement)
    ? windowScroll(offset, options, instance as unknown as Virtualizer<Window, HTMLElement>)
    : elementScroll(offset, options, instance);

/**
 * A `@tanstack/virtual-core` virtualizer for an element that scrolls. `options` is read in a memo,
 * so pass signals inside it and the virtualizer follows them.
 *
 *   const v = createVirtualizer(() => ({ count: rows().length, estimateSize: () => 40, getScrollElement: () => el }));
 *   v.items(); v.totalSize(); v.instance.scrollToIndex(120);
 */
export function createVirtualizer(options: () => ElementVirtualizerOptions) {
  // virtual-core keeps its own state; this counter tells Solid when that state moved.
  const [tick, setTick] = createSignal(0);
  const bump = () => setTick((n) => n + 1);

  const resolve = (o: ElementVirtualizerOptions): VirtualizerOptions<HTMLElement, HTMLElement> => ({
    observeElementRect: observeRect,
    observeElementOffset: observeOffset,
    scrollToFn: scrollTo,
    ...o,
    getScrollElement: () => (o.getScrollElement() ?? null) as Scroller | null,
    onChange: (instance, sync) => {
      bump();
      o.onChange?.(instance, sync);
    },
  });

  // Built empty: `options` is only read in the memo below, so a count that waits on async rows
  // suspends the readers of `items()` instead of throwing in the component body.
  const instance = new Virtualizer<HTMLElement, HTMLElement>(resolve({ count: 0, estimateSize: () => 0, getScrollElement: () => null }));

  // Hand the options to the instance, and again whenever an option signal changes.
  const synced = createMemo(() => {
    instance.setOptions(resolve(options()));
    return {};
  });

  onSettled(() => {
    instance._willUpdate();
    const cleanup = instance._didMount();
    bump();
    // Solid applies updates on a later tick, after the browser has painted the scrolled frame, so
    // rows past the overscan showed up blank while scrolling fast. Flushing in the scroll event
    // (after virtual-core's own listener has moved the range) renders them before that paint.
    const el = instance.scrollElement;
    const onScroll = () => flush();
    el?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el?.removeEventListener("scroll", onScroll);
      cleanup();
    };
  });

  const items = createMemo(() => {
    synced();
    tick();
    // Copies, so a list keyed by value sees fresh positions.
    return instance.getVirtualItems().slice();
  });
  const totalSize = createMemo(() => {
    synced();
    tick();
    return instance.getTotalSize();
  });

  return {
    instance,
    items,
    totalSize,
    /** Re-read the scroll element, e.g. after it mounts or changes. */
    refresh: () => {
      instance._willUpdate();
      bump();
    },
  };
}
