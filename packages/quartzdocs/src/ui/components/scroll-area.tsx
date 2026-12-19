import type { JSX } from "@solidjs/web";
import { Show, createSignal, omit, onSettled } from "solid-js";
import { cn } from "../lib/utils";
import { reducedMotion } from "../lib/motion";

/*
 * Scroll container with thin overlay scrollbars. Scrolling stays the browser's own (wheel, touch,
 * keys, find-in-page); only the bar is drawn. Each track sits inside the frame, `scrollbarInset`
 * from every edge (a little more at a corner whose radius would clip the thumb's cap), and its
 * thumb maps the whole scroll range. A press on the track pages; the thumb drags.
 */

export type ScrollAreaOrientation = "vertical" | "horizontal" | "both";
/** Extra room (px) between a scrollbar and one side of the frame, added to `scrollbarInset`. */
export type ScrollAreaScrollbarMargin = { top?: number; bottom?: number; start?: number; end?: number };

/* Track thickness. Where both bars show, each stops 8px (track + 2px gap) short of the other. */
const TRACK = 6;
const FADE = "24px";
const MIN_THUMB = 18;

/** Distance from a frame end at which a track's rounded cap clears a corner of radius `r` by 1px. */
function cornerClearance(r: number, inset: number) {
  const cap = TRACK / 2;
  const across = r - inset - cap;
  if (r <= 0 || across <= 0) return inset;
  const room = r - cap - 1;
  const along = Math.sqrt(Math.max(0, room * room - across * across));
  return Math.max(inset, Math.ceil(r - cap - along));
}

function fadeMask(orientation: ScrollAreaOrientation): JSX.CSSProperties {
  const y = `linear-gradient(to bottom, transparent, #000 min(${FADE}, var(--scroll-area-overflow-y-start, 0px)), #000 calc(100% - min(${FADE}, var(--scroll-area-overflow-y-end, 0px))), transparent)`;
  const x = `linear-gradient(to right, transparent, #000 min(${FADE}, var(--scroll-area-overflow-x-start, 0px)), #000 calc(100% - min(${FADE}, var(--scroll-area-overflow-x-end, 0px))), transparent)`;
  const image = orientation === "vertical" ? y : orientation === "horizontal" ? x : `${y}, ${x}`;
  return {
    "mask-image": image,
    "-webkit-mask-image": image,
    ...(orientation === "both" ? { "mask-composite": "intersect", "-webkit-mask-composite": "source-in" } : {}),
  };
}

export type ScrollAreaProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "onScroll"> & {
  /** Classes for the element that scrolls. Put `max-h-*` here for an auto-height area. */
  viewportClass?: string;
  /** Ref to the element that scrolls, for scroll listeners, virtualizers and `scrollTo`. */
  viewportRef?: (el: HTMLDivElement) => void;
  /** Fires on the element that scrolls. */
  onScroll?: (event: Event) => void;
  /** Which scrollbars to show. The other axis is clipped. */
  orientation?: ScrollAreaOrientation;
  /** When the bars show: on hover or while scrolling (default), only while scrolling, or always while there is more. */
  type?: "hover" | "scroll" | "always";
  /** How tall it grows before it scrolls. */
  maxHeight?: number | string;
  /** Gap (px) between each scrollbar and the frame edges. Default 4. */
  scrollbarInset?: number;
  /** Extra room on one side, such as a sticky header's height on `top`. */
  scrollbarMargin?: ScrollAreaScrollbarMargin;
  /** Fade content out at an edge while there is more to scroll there. */
  fade?: boolean;
};

type Metrics = { size: number; offset: number; overflow: boolean };
const NONE: Metrics = { size: 0, offset: 0, overflow: false };

export function ScrollArea(props: ScrollAreaProps) {
  const rest = omit(
    props,
    "class",
    "style",
    "viewportClass",
    "viewportRef",
    "onScroll",
    "orientation",
    "type",
    "maxHeight",
    "scrollbarInset",
    "scrollbarMargin",
    "fade",
    "children",
    "aria-label",
    "aria-labelledby",
  );
  const orientation = () => props.orientation ?? "vertical";
  const inset = () => props.scrollbarInset ?? 4;
  let root!: HTMLDivElement;
  let viewport!: HTMLDivElement;
  const tracks: Partial<Record<"x" | "y", HTMLDivElement>> = {};
  const [y, setY] = createSignal<Metrics>(NONE);
  const [x, setX] = createSignal<Metrics>(NONE);
  const [hovering, setHovering] = createSignal(false);
  const [scrolling, setScrolling] = createSignal(false);
  let scrollTimer: number | undefined;
  let scrollRaf: number | undefined;
  let isRtl = false;
  let cornerY = "";
  let cornerX = "";

  function measure() {
    if (!viewport) return;
    const v = viewport;
    const left = isRtl ? -v.scrollLeft : v.scrollLeft;
    const maxY = v.scrollHeight - v.clientHeight;
    const maxX = v.scrollWidth - v.clientWidth;
    if (props.fade) {
      v.style.setProperty("--scroll-area-overflow-y-start", `${Math.max(0, v.scrollTop)}px`);
      v.style.setProperty("--scroll-area-overflow-y-end", `${Math.max(0, maxY - v.scrollTop)}px`);
      v.style.setProperty("--scroll-area-overflow-x-start", `${Math.max(0, left)}px`);
      v.style.setProperty("--scroll-area-overflow-x-end", `${Math.max(0, maxX - left)}px`);
    }
    const axis = (track: HTMLDivElement | undefined, client: number, total: number, pos: number, max: number): Metrics => {
      if (!track || max <= 1) return NONE;
      const len = track.clientHeight || track.clientWidth;
      const vertical = track.clientHeight > track.clientWidth;
      const length = vertical ? track.clientHeight : track.clientWidth;
      const size = Math.max(MIN_THUMB, Math.round((length * client) / total));
      return { size, offset: ((length - size) * Math.min(max, Math.max(0, pos))) / max, overflow: len > 0 };
    };
    setY(orientation() !== "horizontal" ? axis(tracks.y, v.clientHeight, v.scrollHeight, v.scrollTop, maxY) : NONE);
    setX(orientation() !== "vertical" ? axis(tracks.x, v.clientWidth, v.scrollWidth, left, maxX) : NONE);
    if (orientation() === "both") {
      const nextY = maxX > 1 ? "8px" : "0px";
      const nextX = maxY > 1 ? "8px" : "0px";
      if (nextY !== cornerY) {
        cornerY = nextY;
        root.style.setProperty("--scroll-area-corner-y", nextY);
      }
      if (nextX !== cornerX) {
        cornerX = nextX;
        root.style.setProperty("--scroll-area-corner-x", nextX);
      }
    }
  }

  function insets() {
    const cs = getComputedStyle(root);
    const cap = Math.min(root.offsetWidth, root.offsetHeight) / 2;
    isRtl = cs.direction === "rtl";
    const radius = (corner: string) => Math.min(parseFloat(cs.getPropertyValue(`border-${corner}-radius`)) || 0, cap);
    const [tl, tr, bl, br] = [radius("top-left"), radius("top-right"), radius("bottom-left"), radius("bottom-right")];
    const [topEnd, bottomEnd, bottomStart] = isRtl ? [tl, bl, br] : [tr, br, bl];
    const set = (name: string, value: string) => root.style.getPropertyValue(name) !== value && root.style.setProperty(name, value);
    set("--scroll-area-end-top", `${cornerClearance(topEnd, inset())}px`);
    set("--scroll-area-end-bottom", `${cornerClearance(bottomEnd, inset())}px`);
    set("--scroll-area-end-start", `${cornerClearance(bottomStart, inset())}px`);
    set("--scroll-area-end-end", `${cornerClearance(bottomEnd, inset())}px`);
  }

  onSettled(() => {
    insets();
    measure();
    const ro = new ResizeObserver(() => {
      insets();
      measure();
    });
    ro.observe(root);
    ro.observe(viewport);
    // Content growing (new rows, fonts) changes the range without resizing the viewport.
    const watch = () => Array.from(viewport.children).forEach((c) => ro.observe(c));
    watch();
    const mo = new MutationObserver(() => {
      watch();
      measure();
    });
    mo.observe(viewport, { childList: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
      window.clearTimeout(scrollTimer);
      if (scrollRaf !== undefined) window.cancelAnimationFrame(scrollRaf);
    };
  });

  function onScroll(e: Event) {
    if (scrollRaf === undefined) {
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = undefined;
        measure();
      });
    }
    if (!scrolling()) setScrolling(true);
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => setScrolling(false), 700);
    props.onScroll?.(e);
  }

  const overflowing = () => y().overflow || x().overflow;
  const vars = (): JSX.CSSProperties => ({
    "--scroll-area-inset": `${inset()}px`,
    "--scroll-area-margin-top": `${props.scrollbarMargin?.top ?? 0}px`,
    "--scroll-area-margin-bottom": `${props.scrollbarMargin?.bottom ?? 0}px`,
    "--scroll-area-margin-start": `${props.scrollbarMargin?.start ?? 0}px`,
    "--scroll-area-margin-end": `${props.scrollbarMargin?.end ?? 0}px`,
    ...(typeof props.style === "object" ? props.style : {}),
  });

  return (
    <div
      ref={root}
      data-slot="scroll-area"
      data-orientation={orientation()}
      data-type={props.type ?? "hover"}
      data-hovering={hovering() && props.type !== "scroll" ? "" : undefined}
      data-scrolling={scrolling() ? "" : undefined}
      class={cn("group/scroll-area relative min-h-0 overflow-hidden rtl:[--scroll-area-dir:-1]", props.class)}
      style={vars()}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovering(true)}
      onPointerLeave={() => setHovering(false)}
      {...rest}
    >
      <div
        ref={(el) => {
          viewport = el;
          props.viewportRef?.(el);
        }}
        data-slot="scroll-area-viewport"
        role={props["aria-label"] || props["aria-labelledby"] ? "region" : undefined}
        aria-label={props["aria-label"]}
        aria-labelledby={props["aria-labelledby"]}
        tabindex={overflowing() ? 0 : undefined}
        onScroll={onScroll}
        class={cn(
          "size-full rounded-[inherit] overscroll-contain scrollbar-none outline-none focus-key:focus-border",
          orientation() === "vertical" ? "overflow-x-hidden overflow-y-auto" : orientation() === "horizontal" ? "overflow-x-auto overflow-y-hidden" : "overflow-auto",
          props.viewportClass,
        )}
        style={{
          ...(props.maxHeight !== undefined ? { "max-height": typeof props.maxHeight === "number" ? `${props.maxHeight}px` : props.maxHeight } : {}),
          ...(props.fade ? fadeMask(orientation()) : {}),
        }}
      >
        {props.children}
      </div>
      <Show when={orientation() !== "horizontal"}>
        <ScrollBar axis="y" metrics={y()} track={(el) => (tracks.y = el)} viewport={() => viewport} />
      </Show>
      <Show when={orientation() !== "vertical"}>
        <ScrollBar axis="x" metrics={x()} track={(el) => (tracks.x = el)} viewport={() => viewport} />
      </Show>
    </div>
  );
}

/** One overlay scrollbar, hidden from assistive tech: it only shows where you are. */
function ScrollBar(props: { axis: "x" | "y"; metrics: Metrics; track: (el: HTMLDivElement) => void; viewport: () => HTMLDivElement }) {
  const vertical = props.axis === "y";
  const inset = "var(--scroll-area-inset, 4px)";
  const place: JSX.CSSProperties = vertical
    ? {
        top: `calc(var(--scroll-area-end-top, ${inset}) + var(--scroll-area-margin-top, 0px))`,
        bottom: `calc(var(--scroll-area-end-bottom, ${inset}) + var(--scroll-area-margin-bottom, 0px) + var(--scroll-area-corner-y, 0px))`,
        "inset-inline-end": `calc(${inset} + var(--scroll-area-margin-end, 0px))`,
        width: `${TRACK}px`,
      }
    : {
        "inset-inline-start": `calc(var(--scroll-area-end-start, ${inset}) + var(--scroll-area-margin-start, 0px))`,
        "inset-inline-end": `calc(var(--scroll-area-end-end, ${inset}) + var(--scroll-area-margin-end, 0px) + var(--scroll-area-corner-x, 0px))`,
        bottom: `calc(${inset} + var(--scroll-area-margin-bottom, 0px))`,
        height: `${TRACK}px`,
      };
  const [dragging, setDragging] = createSignal(false);

  /** A press on the track pages toward the pointer; on the thumb it starts a drag. */
  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    const v = props.viewport();
    const track = e.currentTarget as HTMLDivElement;
    const thumb = (e.target as HTMLElement).closest("[data-slot=scroll-area-thumb]");
    const rect = track.getBoundingClientRect();
    const rtl = getComputedStyle(v).direction === "rtl";
    if (!thumb) {
      const at = vertical ? e.clientY - rect.top : rtl ? rect.right - e.clientX : e.clientX - rect.left;
      const dir = at < props.metrics.offset ? -1 : 1;
      const page = (vertical ? v.clientHeight : v.clientWidth) * 0.9 * dir;
      v.scrollBy({ [vertical ? "top" : "left"]: rtl && !vertical ? -page : page, behavior: reducedMotion() ? "auto" : "smooth" });
      return;
    }
    e.preventDefault();
    track.setPointerCapture(e.pointerId);
    setDragging(true);
    const start = vertical ? e.clientY : e.clientX;
    const startScroll = vertical ? v.scrollTop : v.scrollLeft;
    const length = vertical ? rect.height : rect.width;
    const range = vertical ? v.scrollHeight - v.clientHeight : v.scrollWidth - v.clientWidth;
    const ratio = range / Math.max(1, length - props.metrics.size);
    const move = (ev: PointerEvent) => {
      const delta = ((vertical ? ev.clientY : ev.clientX) - start) * ratio;
      if (vertical) v.scrollTop = startScroll + delta;
      else v.scrollLeft = startScroll + (rtl ? -delta : delta);
    };
    const up = () => {
      setDragging(false);
      track.removeEventListener("pointermove", move);
      track.removeEventListener("pointerup", up);
      track.removeEventListener("pointercancel", up);
    };
    track.addEventListener("pointermove", move);
    track.addEventListener("pointerup", up);
    track.addEventListener("pointercancel", up);
  }

  return (
    <div
      ref={props.track}
      aria-hidden="true"
      data-slot="scroll-area-scrollbar"
      data-orientation={vertical ? "vertical" : "horizontal"}
      data-dragging={dragging() ? "" : undefined}
      onPointerDown={onPointerDown}
      class={cn(
        "absolute z-30 flex touch-none rounded-full opacity-0 transition-opacity delay-300 duration-calm select-none motion-reduce:transition-none",
        "after:absolute after:-inset-1",
        props.metrics.overflow ? "" : "pointer-events-none invisible",
        "group-data-hovering/scroll-area:opacity-100 group-data-hovering/scroll-area:delay-0 group-data-hovering/scroll-area:duration-quick",
        "group-data-scrolling/scroll-area:opacity-100! group-data-scrolling/scroll-area:delay-0 group-data-scrolling/scroll-area:duration-0",
        "group-data-[type=always]/scroll-area:opacity-100 data-dragging:opacity-100",
        vertical ? "flex-col" : "flex-row",
      )}
      style={place}
    >
      <div
        data-slot="scroll-area-thumb"
        class={cn(
          "relative z-10 shrink-0 rounded-full bg-(--scrollbar) transition-colors duration-quick hover:bg-(--scrollbar-hover) active:bg-(--scrollbar-hover)",
          vertical ? "w-full" : "h-full",
        )}
        style={
          vertical
            ? { height: `${props.metrics.size}px`, transform: `translateY(${props.metrics.offset}px)` }
            : { width: `${props.metrics.size}px`, transform: `translateX(calc(${props.metrics.offset}px * var(--scroll-area-dir, 1)))` }
        }
      />
    </div>
  );
}
