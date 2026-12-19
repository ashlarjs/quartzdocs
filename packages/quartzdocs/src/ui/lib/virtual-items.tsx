import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createMemo, createSignal, onSettled, untrack } from "solid-js";
import { createVirtualizer } from "./virtual";

/*
 * Virtual rows inside a scrolling ancestor. Lists that find their items in the DOM (Command,
 * MenuList) can no longer read their order from the DOM alone, since only the rows in view
 * render: the virtual block registers a VirtualSource, and the list merges the source's values
 * into its DOM order where the block sits. Feeds (ChatHistory, AgentLog) use it without a list.
 *
 * With no scrolling ancestor the rows window against the page's own scroll.
 */

export type VirtualSource = {
  /** The element holding the virtual rows; DOM items inside it are the source's, not static. */
  container: () => HTMLElement | undefined;
  /** Every value, rendered or not, in order. */
  values: () => string[];
  /** Scrolls the row for `value` into view, which renders it. */
  reveal: (value: string) => void;
  /** Activates the row for `value` (clicks it once rendered). */
  select: (value: string) => void;
};

/** A navigable entry: a static DOM item, or a value from a virtual source (with its row if rendered). */
export type ListEntry = { value: string; el?: HTMLElement; virtual?: boolean };

/** The list's items in order: static DOM items, with each source's values spliced in at its place. */
export function mergeEntries(dom: HTMLElement[], valueOf: (el: HTMLElement) => string, sources: Iterable<VirtualSource>): ListEntry[] {
  const list = [...sources].filter((s) => s.container());
  const own = (el: HTMLElement) => list.some((s) => s.container()!.contains(el));
  const out: ListEntry[] = [];
  const placed = new Set<VirtualSource>();
  const place = (before?: HTMLElement) => {
    for (const s of list) {
      if (placed.has(s)) continue;
      // A source goes before the first static item that follows its container.
      if (before && !(s.container()!.compareDocumentPosition(before) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      placed.add(s);
      for (const value of s.values()) out.push({ value, virtual: true });
    }
  };
  for (const el of dom) {
    if (own(el)) continue;
    place(el);
    out.push({ value: valueOf(el), el });
  }
  place();
  return out;
}

/** The nearest ancestor that scrolls vertically, or the element itself. */
export function scrollParent(el: HTMLElement | undefined): HTMLElement | undefined {
  for (let n = el; n; n = n.parentElement ?? undefined) {
    const { overflowY } = getComputedStyle(n);
    if (overflowY === "auto" || overflowY === "scroll") return n;
  }
  return undefined;
}

export type VirtualItemsProps<T> = {
  items: readonly T[];
  /** Identity of an item; also what the list highlights and selects. */
  value: (item: T) => string;
  /** Items the keyboard skips (they still render). */
  disabled?: (item: T) => boolean;
  children: (item: T) => JSX.Element;
  /** Row height before measuring. */
  estimateSize: number;
  overscan?: number;
  /** Registers the source with the list; returns the unregister. */
  register?: (source: VirtualSource) => () => void;
  /** Called when the values change without the rendered rows changing. */
  onValuesChange?: () => void;
  /** CSS selector for a rendered row, given its escaped value. */
  rowSelector: (escapedValue: string) => string;
  /** Render as a `<ul>` with `<li>` spacers, for rows that are list items. */
  list?: boolean;
  class?: string;
};

export function VirtualItems<T>(props: VirtualItemsProps<T>) {
  let container: HTMLElement | undefined;
  let scroller: HTMLElement | Window | undefined;
  // Found on first use: the virtualizer asks for it as it mounts, when the rows' container is in place.
  const scrollEl = () => {
    if (!scroller && container) scroller = scrollParent(container.parentElement ?? undefined) ?? window;
    return scroller;
  };
  // Bumped once mounted, so the offset below is read with the layout in place.
  const [layout, setLayout] = createSignal(0, { ownedWrite: true });

  const values = createMemo(() => props.items.map((item) => props.value(item)));
  // What the keyboard walks: every value but the disabled ones.
  const enabled = createMemo(() => (props.disabled ? props.items.filter((item) => !props.disabled!(item)).map((item) => props.value(item)) : values()));

  // Where the block starts inside the scroller: static rows or padding above it.
  const offset = () => {
    const el = scrollEl();
    if (!container || !el) return 0;
    if (el === window) {
      // From the top of the document.
      let top = 0;
      for (let n: HTMLElement | null = container; n; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
      return top;
    }
    // Layout offsets, not screen boxes: a list that measures while it animates in (a palette
    // zooming, a popup sliding) would carry that transform.
    let top = 0;
    let n: HTMLElement | null = container;
    const box = el as HTMLElement;
    while (n && n !== box) {
      top += n.offsetTop;
      const parent = n.offsetParent as HTMLElement | null;
      if (parent && parent !== box && !box.contains(parent)) {
        // The scroller is not positioned: both offsets share that outer parent.
        top -= box.offsetTop + box.clientTop;
        break;
      }
      n = parent;
    }
    return top;
  };

  const virtualizer = createVirtualizer(() => {
    const vals = values();
    const size = props.estimateSize;
    layout();
    const margin = untrack(offset);
    return {
      count: vals.length,
      getScrollElement: scrollEl,
      estimateSize: () => size,
      getItemKey: (index: number) => vals[index] ?? index,
      overscan: props.overscan ?? 8,
      scrollMargin: margin,
    };
  });
  const instance = virtualizer.instance;

  const rowOf = (value: string) => container?.querySelector<HTMLElement>(props.rowSelector(CSS.escape(value)));

  const reveal = (value: string) => {
    const index = values().indexOf(value);
    const item = index >= 0 ? instance["getMeasurements"]()[index] /* private in the types; the up-to-date layout */ : undefined;
    const scroller = scrollEl();
    if (!item || !scroller) return;
    const page = scroller === window;
    const box = page ? document.documentElement : (scroller as HTMLElement);
    // Padding the scroller keeps clear of the row (a floating field above, a footer below).
    const style = getComputedStyle(box);
    const padTop = parseFloat(style.scrollPaddingTop) || 0;
    const padBottom = parseFloat(style.scrollPaddingBottom) || 0;
    const view = page ? window.innerHeight : box.clientHeight;
    const now = page ? window.scrollY : box.scrollTop;
    let top = now;
    if (item.start - padTop < top) top = item.start - padTop;
    else if (item.end + padBottom > top + view) top = item.end + padBottom - view;
    if (top !== now) scroller.scrollTo({ top: Math.max(0, top) });
  };

  const select = (value: string) => {
    const row = rowOf(value);
    if (row) return row.click();
    // Not rendered yet: bring it into view, then click it once the range has caught up.
    reveal(value);
    let tries = 0;
    const retry = () => {
      const el = rowOf(value);
      if (el) el.click();
      else if (++tries < 5) requestAnimationFrame(retry);
    };
    requestAnimationFrame(retry);
  };

  const check = () => {
    if (Math.abs(offset() - instance.options.scrollMargin) > 0.5) setLayout((n) => n + 1);
  };

  onSettled(() => {
    const el = scrollEl();
    const unregister = untrack(() => props.register?.({ container: () => container, values: enabled, reveal, select }));
    // Rows come and go as the list scrolls; the browser's scroll anchoring would fight that. In
    // the page's own scroll, only the rows opt out, so the rest of the page keeps its anchoring.
    if (el && el !== window) (el as HTMLElement).style.overflowAnchor = "none";
    else if (container) container.style.overflowAnchor = "none";
    // The block's offset is only right once the list is laid out and visible (a preview or popup
    // may mount hidden), and moves when the rows above it change: re-read it when sizes change.
    const ro = new ResizeObserver(check);
    ro.observe(el && el !== window ? (el as HTMLElement) : document.documentElement);
    if (container) ro.observe(container);
    const frame = requestAnimationFrame(check);
    return () => {
      ro.disconnect();
      rowSizes.disconnect();
      cancelAnimationFrame(frame);
      unregister?.();
    };
  });

  // New values (a new search) can move the block: static rows above it filter too. Re-read the
  // offset once they have laid out.
  createEffect(values, () => {
    const frame = requestAnimationFrame(check);
    untrack(() => props.onValuesChange?.());
    return () => cancelAnimationFrame(frame);
  });

  const rows = createMemo(() => {
    const items = props.items;
    return virtualizer
      .items()
      .map((v) => ({ item: items[v.index], index: v.index, value: values()[v.index] }))
      .filter((r): r is { item: T; index: number; value: string } => r.item !== undefined);
  });

  const spacers = createMemo(() => {
    const v = virtualizer.items();
    const total = virtualizer.totalSize();
    if (!v.length) return { top: 0, bottom: 0 };
    const margin = instance.options.scrollMargin;
    return { top: v[0].start - margin, bottom: Math.max(0, total - (v[v.length - 1].end - margin)) };
  });

  // Rows with their own layout differ from the estimate: measure what renders, and again when a
  // row changes height (it animates in, grows a branch, wraps differently). The observer reports
  // each row as it starts watching it, so it does all the measuring, outside the effect.
  const indexOf = new WeakMap<Element, number>();
  let observed = new Set<HTMLElement>();
  const measure = (el: HTMLElement, index: number) => {
    const h = el.offsetHeight;
    if (h && Math.abs(h - (instance.measurementsCache[index]?.size ?? h)) > 0.5) instance.resizeItem(index, h);
  };
  const rowSizes = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const index = indexOf.get(entry.target);
      if (index !== undefined && entry.target.isConnected) measure(entry.target as HTMLElement, index);
    }
  });
  createEffect(
    () => rows(),
    (list) => {
      const next = new Set<HTMLElement>();
      for (const { value, index } of list) {
        const el = rowOf(value);
        if (!el) continue;
        next.add(el);
        indexOf.set(el, index);
        rowSizes.observe(el);
      }
      for (const el of observed) if (!next.has(el)) rowSizes.unobserve(el);
      observed = next;
    },
  );

  const body = () => (
    // Keyed by the item itself, like a plain For: a replaced item (renamed, re-statused) remounts.
    <For each={rows()} keyed={(r) => r.item}>
      {(row) => props.children(untrack(row).item)}
    </For>
  );
  return (
    <Show
      when={props.list}
      fallback={
        <div ref={(el) => (container = el)} data-slot="virtual-items" class={props.class}>
          <div aria-hidden="true" data-slot="virtual-spacer" style={{ height: `${spacers().top}px` }} />
          {body()}
          <div aria-hidden="true" data-slot="virtual-spacer" style={{ height: `${spacers().bottom}px` }} />
        </div>
      }
    >
      <ul ref={(el) => (container = el)} data-slot="virtual-items" class={props.class}>
        <li role="presentation" aria-hidden="true" data-slot="virtual-spacer" style={{ height: `${spacers().top}px` }} />
        {body()}
        <li role="presentation" aria-hidden="true" data-slot="virtual-spacer" style={{ height: `${spacers().bottom}px` }} />
      </ul>
    </Show>
  );
}
