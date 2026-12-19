import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, createUniqueId, For, omit, onSettled } from "solid-js";
import { cn } from "../lib/utils";
import { reducedMotion } from "../lib/motion";
import { useLabels } from "./locale-provider";
import { createHeadingState, keepInView, OutlineList, type OutlineItem, type OutlineTrack, type OutlineVariant } from "./outline";

/*
 * The page outline folded into a rail of short lines at the edge of the screen. The line for the
 * section being read is longer and solid and its neighbours fade with distance, so the rail reads
 * as a small map of the page. Pointing at the rail (or pressing it) opens the same list and track
 * as Outline beside it.
 *
 *   <FloatingOutline items={[{ id: "usage", title: "Usage", depth: 2 }, …]} />      fixed to the end edge
 *   <FloatingOutline items={items} side="start" openOn="press" />
 *   <FloatingOutline items={items} root={scrollBox} strategy="absolute" />           inside a scroll container
 *
 * shortcut: the panel opens beside the rail, centred on it, and doesn't flip when the rail sits
 * near a screen edge; the rail is centred vertically, so that only matters for very long lists.
 * On a phone or in a narrow container the panel narrows to the room beside the rail (ASH-111).
 */

export type FloatingOutlineItem = OutlineItem;

export type FloatingOutlineProps = Omit<JSX.HTMLAttributes<HTMLElement>, "title" | "children"> & {
  items: readonly OutlineItem[];
  /** Heading of the open panel and the rail's accessible name. Defaults to the locale's "On this page". */
  title?: string;
  /** Screen edge the rail sits on, in reading direction. Default "end". */
  side?: "start" | "end";
  /** `hover` opens when the pointer rests on the rail; `press` only on click or tap. Default "hover". */
  openOn?: "hover" | "press";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** What the panel's track lights, as in Outline. Default "section". */
  variant?: OutlineVariant;
  /** The panel's track shape, as in Outline. Default "stepped". */
  track?: OutlineTrack;
  /** A heading is current once its top passes this many px from the top of the scroll area. Default 112. */
  activeLine?: number;
  /** The scroll container the headings live in. Defaults to the window. */
  root?: HTMLElement;
  /** `fixed` to the viewport, or `absolute` inside a positioned box (pair it with `root`). Default "fixed". */
  strategy?: "fixed" | "absolute";
  /** Gap from the edge in px. Default 16. */
  offset?: number;
  /** Ms the pointer rests before the panel opens. Default 120. */
  openDelay?: number;
  /** Ms after the pointer leaves before the panel closes. Default 260. */
  closeDelay?: number;
};

const BAR_WIDTH = { 2: 14, 3: 10, 4: 7 } as const;
const ACTIVE_WIDTH = 22;
/** Line opacity by distance from the current section: a lens around where the reader is. */
const FALLOFF = [1, 0.5, 0.34];
const FAR = 0.2;
const DEFAULT_LINE = 112;
/** The panel's distance from the rail (`ms-2` / `me-2`), and the least space it leaves at the far edge. */
const PANEL_GAP = 8;
const PANEL_GUTTER = 8;

/** Rail of lines at the screen edge that opens into the page outline. */
export function FloatingOutline(props: FloatingOutlineProps) {
  const labels = useLabels("floatingOutline");
  const rest = omit(
    props,
    "items",
    "title",
    "side",
    "openOn",
    "open",
    "defaultOpen",
    "onOpenChange",
    "variant",
    "track",
    "activeLine",
    "root",
    "strategy",
    "offset",
    "openDelay",
    "closeDelay",
    "class",
    "style",
  );
  const title = () => props.title ?? labels().onThisPage;
  const side = () => props.side ?? "end";
  const press = () => (props.openOn ?? "hover") === "press";
  const ids = createMemo(() => props.items.map((i) => i.id));
  // Always tracks the page position: the panel shows it as a percentage.
  const state = createHeadingState(ids, () => props.activeLine ?? DEFAULT_LINE, () => true, () => props.root);
  const activeIndex = createMemo(() => Math.max(0, ids().indexOf(state.active() ?? "")));

  const [internalOpen, setInternalOpen] = createSignal(props.defaultOpen ?? false);
  // Opened or closed from the keyboard: the panel appears and leaves at once instead of animating.
  const [instant, setInstant] = createSignal(false);
  const open = () => props.open ?? internalOpen();
  const setOpen = (next: boolean) => {
    if (next === open()) return;
    setInternalOpen(next);
    props.onOpenChange?.(next);
  };

  const panelId = createUniqueId();
  let nav: HTMLElement | undefined;
  let trigger: HTMLButtonElement | undefined;
  const [box, setBox] = createSignal<HTMLDivElement>();
  const [list, setList] = createSignal<HTMLUListElement>();
  keepInView(box, list, state.active);
  let timer: ReturnType<typeof setTimeout> | undefined;

  // The panel is 16rem wide, but never wider than the room between the rail and the edge of its
  // containing block (the viewport when fixed, the positioned parent when absolute), less a gutter.
  const [room, setRoom] = createSignal<number>();
  const measureRoom = () => {
    if (!nav) return;
    const rail = nav.getBoundingClientRect();
    const parent = (props.strategy ?? "fixed") === "absolute" ? (nav.offsetParent as HTMLElement | null) : null;
    const edge = parent ? parent.getBoundingClientRect() : { left: 0, right: document.documentElement.clientWidth };
    const rtl = getComputedStyle(nav).direction === "rtl";
    const opensLeft = (side() === "end") !== rtl;
    const space = opensLeft ? rail.left - edge.left : edge.right - rail.right;
    setRoom(Math.max(0, Math.floor(space - PANEL_GAP - PANEL_GUTTER)));
  };
  createEffect(open, (isOpen) => {
    if (!isOpen) return;
    measureRoom();
    window.addEventListener("resize", measureRoom);
    return () => window.removeEventListener("resize", measureRoom);
  });

  const schedule = (next: boolean) => {
    clearTimeout(timer);
    setInstant(false);
    timer = setTimeout(() => setOpen(next), next ? (props.openDelay ?? 120) : (props.closeDelay ?? 260));
  };
  const links = () => [...(list()?.querySelectorAll<HTMLAnchorElement>("a[data-outline-id]") ?? [])];
  const focusLink = (i: number) => links()[i]?.focus({ preventScroll: true });

  // Close on a press outside.
  onSettled(() => {
    const onDown = (e: PointerEvent) => {
      if (open() && nav && !nav.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      clearTimeout(timer);
    };
  });

  // The list's links mark the entry current; this scrolls to it (smoothly, and inside `root` without
  // touching the page), and closes the panel after a press or a keyboard choice.
  const onListClick = (e: MouseEvent) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-outline-id]");
    const el = link && document.getElementById(link.dataset.outlineId!);
    if (!link || !el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    if (!props.root) history.replaceState(null, "", `#${el.id}`);
    if (press() || e.detail === 0) {
      setInstant(e.detail === 0);
      setOpen(false);
      trigger?.focus({ preventScroll: true });
    }
  };

  const onPanelKey = (e: KeyboardEvent) => {
    const all = links();
    const at = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (e.key === "Escape") {
      e.preventDefault();
      setInstant(true);
      setOpen(false);
      trigger?.focus({ preventScroll: true });
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      focusLink(at < 0 ? activeIndex() : (at + step + all.length) % all.length);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      focusLink(e.key === "Home" ? 0 : all.length - 1);
    }
  };

  const openAndFocus = (fromKeyboard: boolean) => {
    clearTimeout(timer);
    setInstant(fromKeyboard);
    setOpen(true);
    requestAnimationFrame(() => focusLink(activeIndex()));
  };

  const hover = (e: PointerEvent) => e.pointerType !== "touch" && !press();

  return (
    <nav
      ref={nav}
      data-slot="floating-outline"
      data-side={side()}
      data-open={open() ? "" : undefined}
      aria-label={title()}
      class={cn("top-1/2 z-40 -translate-y-1/2", (props.strategy ?? "fixed") === "fixed" ? "fixed" : "absolute", props.class)}
      style={{
        [side() === "end" ? "inset-inline-end" : "inset-inline-start"]: `${props.offset ?? 16}px`,
        ...(typeof props.style === "object" ? props.style : {}),
      }}
      onPointerEnter={(e) => hover(e) && schedule(true)}
      onPointerLeave={(e) => hover(e) && schedule(false)}
      onFocusOut={(e) => {
        if (nav && !nav.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      {...rest}
    >
      <button
        ref={trigger}
        type="button"
        data-slot="floating-outline-trigger"
        aria-label={title()}
        aria-expanded={open() ? "true" : "false"}
        aria-controls={panelId}
        onClick={(e) => (press() && open() ? setOpen(false) : openAndFocus(e.detail === 0))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openAndFocus(true);
          } else if (e.key === "Escape" && open()) {
            setInstant(true);
            setOpen(false);
          }
        }}
        class={cn(
          "flex cursor-pointer flex-col rounded-control px-2 py-3 outline-none transition-opacity duration-standard ease-ash focus-key:focus-border",
          side() === "end" ? "items-end" : "items-start",
          props.items.length > 24 ? "gap-1" : "gap-[7px]",
          open() && "opacity-40",
        )}
      >
        <For each={props.items}>
          {(item, i) => {
            const distance = () => Math.abs(i() - activeIndex());
            return (
              <span
                aria-hidden="true"
                data-slot="floating-outline-bar"
                data-active={distance() === 0 ? "" : undefined}
                class="block h-0.5 shrink-0 rounded-full bg-foreground motion-safe:transition-[transform,opacity] motion-safe:duration-standard motion-safe:ease-ash"
                style={{
                  width: `${ACTIVE_WIDTH}px`,
                  "transform-origin": side() === "end" ? "right" : "left",
                  transform: `scaleX(${distance() === 0 ? 1 : BAR_WIDTH[item.depth] / ACTIVE_WIDTH})`,
                  opacity: String(FALLOFF[distance()] ?? FAR),
                }}
              />
            );
          }}
        </For>
      </button>

      <div
        id={panelId}
        data-slot="floating-outline-panel"
        inert={!open()}
        style={room() != null ? { "--floating-outline-room": `${room()}px` } : undefined}
        class={cn(
          "absolute top-1/2 flex w-64 max-w-[var(--floating-outline-room,16rem)] -translate-y-1/2 flex-col gap-2 frame-lg frame-p-2 border border-border bg-popover text-popover-foreground shadow-surface text-ui text-popover-foreground",
          // A bridge across the gap, so the pointer can travel from the rail without closing the panel.
          "before:absolute before:inset-y-0 before:w-3 before:content-['']",
          side() === "end" ? "end-full me-2 origin-right before:-end-3 rtl:origin-left" : "start-full ms-2 origin-left before:-start-3 rtl:origin-right",
          "transition-[opacity,scale,translate,visibility] motion-reduce:transition-opacity",
          instant() && "transition-none",
          open()
            ? "visible scale-100 translate-x-0 opacity-100 duration-standard ease-ash"
            : cn(
                "pointer-events-none invisible scale-[0.98] opacity-0 duration-quick ease-exit motion-reduce:scale-100 motion-reduce:translate-x-0",
                side() === "end" ? "translate-x-1.5 rtl:-translate-x-1.5" : "-translate-x-1.5 rtl:translate-x-1.5",
              ),
        )}
      >
        <div class="flex items-baseline justify-between gap-3 px-1 pt-0.5">
          <p class="font-medium text-foreground">{title()}</p>
          <span class="text-ui-sm tabular-nums text-fg-tertiary">{Math.round(state.position() * 100)}%</span>
        </div>
        <div
          ref={setBox}
          class="max-h-[min(26rem,70svh)] overflow-y-auto overscroll-contain ps-1 pe-2 scrollbar-thin scroll-fade-y"
          onClick={onListClick}
          onKeyDown={onPanelKey}
        >
          <OutlineList
            items={props.items}
            mode={props.variant ?? "section"}
            shape={props.track ?? "stepped"}
            state={state}
            onSelect={state.select}
            ref={setList}
          />
        </div>
      </div>
    </nav>
  );
}
