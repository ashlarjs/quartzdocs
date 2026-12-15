import { Popover as KPopover } from "@kobalte/core/popover";
import type { JSX } from "@solidjs/web";
import { type Accessor, createEffect, createMemo, createSignal, For, omit, onCleanup, onSettled, Show, untrack } from "solid-js";
import { animate } from "motion";
import { ArrowUpIcon, ChevronDownIcon } from "../icons";
import { cn } from "../lib/utils";
import { DURATION, EASE_DRAWER, EASE_IN_OUT, reducedMotion, SPRING_PANEL } from "../lib/motion";
import { buttonVariants } from "./button";
import { useLocale } from "./locale-provider";

/*
 * The page outline: links to the page's headings, with a track that steps in for nested headings
 * and lights up beside the section being read.
 *
 *   <Outline items={[{ id: "usage", title: "Usage", depth: 2 }, …]} />      sticky rail beside the article
 *   <Outline items={items} track="line" />                                  one straight rail; nesting by indent only
 *   <OutlinePopover items={items} />                                         one button on narrow screens
 *   const active = useActiveHeading(() => ["usage", "api"], { line: 112 })
 *
 * Ids are the headings' `id`s. The list renders on the server; the track and the current section
 * are measured after hydration.
 *
 * shortcut: OutlinePopover uses Kobalte's Popover with token styles and the list scrolls natively;
 * switch to the shared Popover and ScrollArea components once they land.
 */

export type OutlineItem = { id: string; title: string; depth: 2 | 3 | 4 };
export type OutlineVariant = "section" | "range" | "progress";
/** `stepped` moves the track in for nested headings; `line` keeps one straight rail and indents only the text. */
export type OutlineTrack = "stepped" | "line";

/** Track x per depth (px from the list's start edge) and the length of the step between depths. */
const TRACK_X = { 2: 1, 3: 13, 4: 13 } as const;
const STEP = 8;
const DEFAULT_LINE = 112;
/** Px a heading has to travel past the line before the current section changes back. */
const HYSTERESIS = 8;
/** Quiet time after a click before scrolling picks the section again. */
const SETTLE_MS = 150;
/** `progress` chases the scroll position, so it gets a softer spring than the section steps. */
const SPRING_PROGRESS = { type: "spring", stiffness: 160, damping: 30, mass: 0.5 } as const;

export type HeadingState = {
  active: Accessor<string | undefined>;
  /** The last heading still on screen (the `range` variant). */
  lastVisible: Accessor<string | undefined>;
  /** How far down the page the reader is, 0–1 (the `progress` variant). */
  position: Accessor<number>;
  /** Mark a clicked entry current and hold it while its scroll runs. */
  select: (id: string) => void;
};

/**
 * Tracks the section being read in the window, or in `root` when given (a scroll container). Shared
 * with FloatingOutline.
 */
export function createHeadingState(
  ids: Accessor<readonly string[]>,
  line: Accessor<number>,
  trackPosition: Accessor<boolean>,
  root: Accessor<HTMLElement | undefined> = () => undefined,
): HeadingState {
  // Derived writable signals: they start at the first heading, and restart there when the headings change.
  const [active, setActive] = createSignal<string | undefined>(() => ids()[0]);
  const [lastVisible, setLastVisible] = createSignal<string | undefined>(() => ids()[0]);
  const [position, setPosition] = createSignal(0);
  // A clicked entry holds while its jump or smooth scroll runs, so the track doesn't march
  // through every section in between (or land on a neighbour the page can't scroll past).
  let locked = false;
  let settle: ReturnType<typeof setTimeout> | undefined;
  let afterSettle = () => {};
  const unlockSoon = () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      locked = false;
      afterSettle();
    }, SETTLE_MS);
  };
  onCleanup(() => clearTimeout(settle));

  createEffect(
    () => ({ key: ids().join("\u0000"), line: line(), track: trackPosition(), box: root() }),
    ({ key, line: at0, track, box }) => {
      const els = key
        .split("\u0000")
        .map((id) => (id ? document.getElementById(id) : null))
        .filter((e): e is HTMLElement => !!e);
      let frame = 0;
      const update = () => {
        frame = 0;
        const doc = box ?? document.documentElement;
        // clientHeight stays put while a phone's toolbar slides; the clamp ignores overscroll.
        const view = doc.clientHeight;
        const maxScroll = Math.max(0, doc.scrollHeight - view);
        const scrolled = box ? box.scrollTop : window.scrollY;
        const offset = box ? box.getBoundingClientRect().top : 0;
        // The page position doesn't depend on the headings, so it updates even before they exist.
        if (track) {
          const fraction = maxScroll > 0 ? Math.min(1, Math.max(0, scrolled / maxScroll)) : 0;
          setPosition(Math.round(fraction * 1000) / 1000);
        }
        if (!els.length) return;
        const remaining = maxScroll - Math.min(Math.max(scrolled, 0), maxScroll);
        // Over the last screen of scroll the line slides down to the bottom edge, so the short
        // sections at the end take their turn in order instead of the last one jumping in.
        const range = Math.min(view, maxScroll);
        const progress = range > 0 && remaining < range ? 1 - remaining / range : 0;
        const at = at0 + Math.max(0, view - at0) * progress;
        const tops = els.map((el) => el.getBoundingClientRect().top - offset);
        const indexAt = (y: number) => tops.reduce((found, top, i) => (top < y ? i : found), 0);
        let next = indexAt(at);
        // Keep the current section until a heading is clearly past the line.
        const current = els.findIndex((el) => el.id === untrack(active));
        if (current >= 0 && next !== current && indexAt(at - HYSTERESIS) <= current && current <= indexAt(at + HYSTERESIS)) next = current;
        setActive(els[next]!.id);
        let shown = next;
        for (let i = 0; i < tops.length; i++) if (tops[i]! < view) shown = i;
        setLastVisible(els[Math.max(shown, next)]!.id);
      };
      afterSettle = () => {
        const id = untrack(active);
        const el = id ? document.getElementById(id) : null;
        const top = el ? el.getBoundingClientRect().top - (box ? box.getBoundingClientRect().top : 0) : undefined;
        if (top === undefined || top < 0 || top > (box ?? document.documentElement).clientHeight) update();
      };
      const onScroll = () => {
        if (locked) return unlockSoon();
        if (!frame) frame = requestAnimationFrame(update);
      };
      frame = requestAnimationFrame(update);
      const target: HTMLElement | Window = box ?? window;
      target.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      return () => {
        cancelAnimationFrame(frame);
        target.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      };
    },
  );

  return {
    active,
    lastVisible,
    position,
    select(id) {
      setActive(id);
      locked = true;
      unlockSoon();
    },
  };
}

/**
 * The id of the section being read: the last heading whose top is above `line` (px from the top of
 * the viewport). Over the last screen of scroll the line moves down to the bottom edge, so the
 * sections at the end of the page each become current in turn.
 */
export function useActiveHeading(ids: Accessor<readonly string[]>, options: { line?: number } = {}): Accessor<string | undefined> {
  return createHeadingState(ids, () => options.line ?? DEFAULT_LINE, () => false).active;
}

function createScrolledPast(threshold: number) {
  const [scrolled, setScrolled] = createSignal(false);
  onSettled(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  });
  return scrolled;
}

type Track = { d: string; height: number; width: number; active?: { top: number; bottom: number } };

/** One path down the list's start edge, built from the links' offsets; a depth change is a short diagonal. */
function buildTrack(
  list: HTMLElement,
  mode: OutlineVariant,
  shape: OutlineTrack,
  activeId: string | undefined,
  lastId: string | undefined,
  position: number,
): Track | null {
  const links = [...list.querySelectorAll<HTMLElement>("[data-outline-id]")];
  if (links.length === 0) return null;
  let d = "";
  let prevX: number | undefined;
  let current: { top: number; bottom: number } | undefined;
  let last: { top: number; bottom: number } | undefined;
  let firstTop: number | undefined;
  let lastBottom = 0;
  links.forEach((link, i) => {
    const depth = Number(link.dataset.depth) as 2 | 3 | 4;
    const x = shape === "line" ? TRACK_X[2] : (TRACK_X[depth] ?? TRACK_X[2]);
    const top = link.offsetTop;
    const bottom = top + link.offsetHeight;
    const stepped = i > 0 && x !== prevX;
    if (i === 0) d += `M${x} ${top}`;
    else if (stepped) d += `L${x} ${top + STEP}`;
    d += `L${x} ${bottom}`;
    prevX = x;
    const linkTop = stepped ? top + STEP : top;
    if (firstTop === undefined) firstTop = linkTop;
    lastBottom = bottom;
    const range = { top: linkTop, bottom };
    if (link.dataset.outlineId === activeId) current = range;
    if (link.dataset.outlineId === lastId) last = range;
  });
  const base = { d, height: list.scrollHeight, width: (shape === "line" ? TRACK_X[2] : TRACK_X[3]) + 2 };
  if (mode === "progress") {
    // The reader's place in the page's scroll range, drawn straight down the track.
    const from = firstTop ?? 0;
    const at = from + (lastBottom - from) * Math.max(0, Math.min(1, position));
    return { ...base, active: at > from ? { top: from, bottom: at } : undefined };
  }
  // `section` lights the current entry; `range` closes on the last entry the page is showing.
  const start = current ?? last;
  const active =
    start && (mode === "range" ? { top: start.top, bottom: Math.max(start.top, last ? last.bottom : start.bottom) } : { top: start.top, bottom: start.bottom });
  return { ...base, active };
}

/** The list with its track. Shared with FloatingOutline. */
export function OutlineList(props: {
  items: readonly OutlineItem[];
  mode: OutlineVariant;
  shape: OutlineTrack;
  state: HeadingState;
  onSelect: (id: string) => void;
  ref?: (el: HTMLUListElement) => void;
}) {
  let list!: HTMLUListElement;
  let indicator: SVGPathElement | undefined;
  const [track, setTrack] = createSignal<Track | null>(null);
  // The indicator's edges spring instead of a CSS transition: a transition restarts on every
  // section change, so a steady scroll kept interrupting it and squeezed the block to nothing.
  const edges = { top: 0, bottom: 0 };
  let placed = false;
  let anim: { stop: () => void } | undefined;

  const clip = (height: number) => {
    if (indicator) indicator.style.clipPath = `inset(${edges.top}px -2px ${Math.max(0, height - edges.bottom)}px -2px)`;
  };

  const inputs = () => [props.mode, props.shape, props.state.active(), props.state.lastVisible(), props.state.position()] as const;
  /** Rebuilds the track; the effect passes what it tracked, layout callbacks read the inputs now. */
  const place = (v: ReturnType<typeof inputs> = untrack(inputs)) => setTrack(buildTrack(list, ...v));

  onSettled(() => {
    place();
    const ro = new ResizeObserver(() => place());
    ro.observe(list);
    return () => ro.disconnect();
  });

  createEffect(
    () => (props.items, inputs()),
    (v) => {
      if (list) place(v);
    },
  );

  createEffect(track, (t) => {
    if (!t?.active) return;
    const to = t.active;
    anim?.stop();
    if (!placed || reducedMotion()) {
      edges.top = to.top;
      edges.bottom = to.bottom;
      placed = true;
      clip(t.height);
      return;
    }
    anim = animate(edges, { top: to.top, bottom: to.bottom }, { ...(untrack(() => props.mode) === "progress" ? SPRING_PROGRESS : SPRING_PANEL), onUpdate: () => clip(t.height) });
  });

  return (
    <ul
      ref={(el) => {
        list = el;
        props.ref?.(el);
      }}
      data-slot="outline-list"
      class="relative flex flex-col py-0.5"
    >
      <Show when={track()}>
        {(t) => (
          <li aria-hidden="true" class="pointer-events-none absolute start-0 top-0 rtl:-scale-x-100">
            <svg width={t().width} height={t().height} viewBox={`0 0 ${t().width} ${t().height}`} fill="none" class="overflow-visible">
              <path d={t().d} class="stroke-border" stroke-width={1} stroke-linejoin="round" />
              <path
                ref={(el) => {
                  indicator = el;
                  clip(t().height);
                }}
                d={t().d}
                data-slot="outline-indicator"
                class="stroke-foreground transition-opacity duration-quick ease-ash motion-reduce:transition-none"
                stroke-width={2}
                stroke-linecap="round"
                stroke-linejoin="round"
                style={{ opacity: t().active ? 1 : 0 }}
              />
            </svg>
          </li>
        )}
      </Show>
      <For each={props.items}>
        {(item) => (
          <li>
            <a
              href={`#${item.id}`}
              data-outline-id={item.id}
              data-depth={item.depth}
              aria-current={props.state.active() === item.id ? "location" : undefined}
              onClick={() => props.onSelect(item.id)}
              class={cn(
                "block rounded-sm py-1 ps-3.5 text-muted-foreground transition-colors duration-instant outline-none hover:text-foreground focus-key:focus-underline aria-[current=location]:text-foreground",
                item.depth === 3 && "ps-6.5 text-ui-sm",
                item.depth === 4 && "ps-9.5 text-ui-sm",
              )}
            >
              <span class="block break-words">{item.title}</span>
            </a>
          </li>
        )}
      </For>
    </ul>
  );
}

/** Keeps the current entry inside the scroll box, moving it only as far as needed and without animation. */
export function keepInView(box: Accessor<HTMLElement | undefined>, list: Accessor<HTMLElement | undefined>, active: Accessor<string | undefined>) {
  createEffect(
    () => [active(), box(), list()] as const,
    ([id, vp, el]) => {
      const link = el?.querySelector<HTMLElement>(`[data-outline-id="${CSS.escape(id ?? "")}"]`);
      if (!vp || !link) return;
      const pad = 24;
      const top = link.offsetTop;
      const bottom = top + link.offsetHeight;
      if (top - pad < vp.scrollTop) vp.scrollTop = Math.max(0, top - pad);
      else if (bottom + pad > vp.scrollTop + vp.clientHeight) vp.scrollTop = bottom + pad - vp.clientHeight;
    },
  );
}

function scrollToTop(e: MouseEvent) {
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
}

function BackToTop(props: { visible: boolean; onClick: (e: MouseEvent) => void }) {
  const locale = useLocale();
  return (
    <a
      href="#top"
      data-slot="outline-back-to-top"
      inert={!props.visible}
      aria-hidden={props.visible ? undefined : "true"}
      onClick={(e) => props.onClick(e)}
      class="flex w-fit items-center gap-1 rounded-sm text-ui-sm text-muted-foreground transition-colors duration-instant outline-none hover:text-foreground focus-key:focus-underline"
    >
      {locale.labels.backToTop}
      <ArrowUpIcon class="size-3" />
    </a>
  );
}

export type OutlineProps = Omit<JSX.HTMLAttributes<HTMLElement>, "title" | "children"> & {
  items: readonly OutlineItem[];
  /** Heading above the list. Defaults to the locale's "On this page"; `null` leaves it out (the nav keeps that as its name). */
  title?: string | null;
  /** A heading is current once its top passes this many px from the top of the viewport. Default 112. */
  activeLine?: number;
  /** Show the locale's "Back to top" link under the list once the page has scrolled 320px. Default true. */
  backToTop?: boolean;
  /** Cap for the whole outline; the list scrolls inside it. Defaults to the viewport minus a sticky offset. */
  maxHeight?: string;
  /** What the track lights: `section` the entry being read, `range` the entries on screen, `progress` how far the page is read. */
  variant?: OutlineVariant;
  /** The track's shape: `stepped` moves in for nested headings, `line` stays one straight rail. Default "stepped". */
  track?: OutlineTrack;
};

/**
 * Sticky-rail outline. It never grows past `maxHeight`: the list scrolls in its own thin area with
 * fades at the cut edges and keeps the current entry in view. Long titles wrap.
 */
export function Outline(props: OutlineProps) {
  const locale = useLocale();
  const rest = omit(props, "items", "title", "activeLine", "backToTop", "maxHeight", "variant", "track", "class", "style", "aria-label");
  const title = () => (props.title === undefined ? locale.labels.onThisPage : props.title);
  const variant = () => props.variant ?? "section";
  const ids = createMemo(() => props.items.map((i) => i.id));
  const state = createHeadingState(ids, () => props.activeLine ?? DEFAULT_LINE, () => variant() === "progress");
  const [box, setBox] = createSignal<HTMLDivElement>();
  const [list, setList] = createSignal<HTMLUListElement>();
  const scrolled = createScrolledPast(320);
  keepInView(box, list, state.active);

  return (
    <nav
      data-slot="outline"
      data-variant={variant()}
      aria-label={props["aria-label"] ?? title() ?? locale.labels.onThisPage}
      style={{ "max-height": props.maxHeight ?? "calc(100svh - 6.5rem)", ...(typeof props.style === "object" ? props.style : {}) }}
      class={cn("flex min-h-0 flex-col gap-3 text-ui", props.class)}
      {...rest}
    >
      <Show when={title() !== null}>
        <p class="shrink-0 font-medium text-foreground">{title()}</p>
      </Show>
      <div ref={setBox} class="-ms-1 min-h-0 flex-1 overflow-y-auto overscroll-contain ps-1 pe-3 scrollbar-thin scroll-fade-y">
        <OutlineList items={props.items} mode={variant()} shape={props.track ?? "stepped"} state={state} onSelect={state.select} ref={setList} />
      </div>
      <Show when={props.backToTop ?? true}>
        {/* The divider belongs to the link: both fade in together, and the row keeps its space. */}
        <div
          data-slot="outline-footer"
          data-visible={scrolled() ? "" : undefined}
          class={cn(
            "shrink-0 border-t border-border pt-3 transition-opacity duration-standard ease-ash motion-reduce:transition-none",
            !scrolled() && "opacity-0",
          )}
        >
          <BackToTop visible={scrolled()} onClick={scrollToTop} />
        </div>
      </Show>
    </nav>
  );
}

export type OutlinePopoverProps = Omit<OutlineProps, "maxHeight" | "style"> & {
  /** Attach to a header or float below a compact trigger. Both stay anchored during page scroll. */
  presentation?: "header" | "floating";
};

/**
 * The outline folded into one button for narrow screens: the title plus the current section once
 * the page has scrolled, opening the same list in a popover as wide as the button.
 */
export function OutlinePopover(props: OutlinePopoverProps) {
  const locale = useLocale();
  const rest = omit(props, "items", "title", "activeLine", "backToTop", "presentation", "variant", "track", "class", "aria-label");
  const title = () => (props.title === undefined ? locale.labels.onThisPage : props.title);
  const variant = () => props.variant ?? "section";
  const ids = createMemo(() => props.items.map((i) => i.id));
  let trigger: HTMLButtonElement | undefined;
  // Always tracks the scroll position: the trigger shows it as a ring.
  const state = createHeadingState(ids, () => props.activeLine ?? DEFAULT_LINE, () => true);
  const [open, setOpen] = createSignal(false);
  const [box, setBox] = createSignal<HTMLDivElement>();
  const [list, setList] = createSignal<HTMLUListElement>();
  const scrolled = createScrolledPast(320);
  keepInView(box, list, state.active);
  const current = createMemo(() => props.items.find((i) => i.id === state.active()));

  // Keep the top edge attached to the header. A single reveal value lets a
  // second press reverse in place without resizing the scroll viewport.
  const [exiting, setExiting] = createSignal(false);
  let panel: HTMLElement | undefined;
  let reveal = 0;
  let animation: { stop(): void } | undefined;
  function extend(expanded: boolean) {
    animation?.stop();
    const target = expanded ? 1 : 0;
    const paint = (value: number) => {
      reveal = value;
      panel?.style.setProperty("--outline-reveal", String(value));
    };
    if (reducedMotion() || reveal === target) {
      paint(target);
      setExiting(false);
      return;
    }
    animation = animate(reveal, target, {
      duration: (expanded ? DURATION.calm : DURATION.standard) * Math.sqrt(Math.abs(target - reveal)),
      ease: expanded ? EASE_DRAWER : EASE_IN_OUT,
      onUpdate: paint,
      onComplete: () => {
        paint(target);
        setExiting(false);
      },
    });
  }
  function changeOpen(next: boolean) {
    if (props.presentation === "header" && next !== open()) {
      setExiting(!next);
      if (panel?.isConnected) extend(next);
    }
    setOpen(next);
  }
  onCleanup(() => animation?.stop());

  return (
    <nav data-slot="outline-popover" aria-label={props["aria-label"] ?? title() ?? locale.labels.onThisPage} class={props.class} {...rest}>
      <KPopover
        open={open()}
        forceMount={exiting()}
        onOpenChange={changeOpen}
        placement="bottom-start"
        gutter={props.presentation === "header" ? 0 : 6}
        overflowPadding={props.presentation === "header" ? 0 : 8}
        flip={!props.presentation}
        sameWidth={props.presentation !== "floating"}
      >
        <KPopover.Trigger ref={trigger} class={cn(buttonVariants({ variant: "secondary" }), "group/trigger w-full")}>
          <span class="flex min-w-0 flex-1 items-center gap-2 text-start">
            <ProgressRing value={state.position()} />
            <span class="shrink-0 text-foreground">{title() ?? locale.labels.onThisPage}</span>
            <Show when={(props.presentation || scrolled()) && current()}>
              {(c) => (
                <>
                  <span aria-hidden="true" class="shrink-0 text-muted-foreground">
                    ·
                  </span>
                  <span class="min-w-0 truncate font-normal text-muted-foreground">{c().title}</span>
                </>
              )}
            </Show>
          </span>
          <ChevronDownIcon
            data-icon="inline-end"
            class="size-3.5 text-muted-foreground transition-transform duration-quick ease-ash group-data-expanded/trigger:rotate-180 motion-reduce:transition-none"
          />
        </KPopover.Trigger>
        <KPopover.Portal>
          {/* Give the absolute popper a viewport-relative offset parent so compositor
              scrolling never moves the panel between positioning updates. */}
          <div class={props.presentation ? "pointer-events-none fixed inset-0 z-50" : "contents"}>
            <KPopover.Content
              ref={(el: HTMLElement) => {
                panel = el;
                if (props.presentation === "header" && open()) extend(true);
              }}
              inert={exiting()}
              data-slot="outline-popover-content"
              data-presentation={props.presentation}
              style={props.presentation ? {
                "max-height": "min(24rem, 46dvh, var(--kb-popper-content-available-height))",
                animation: props.presentation === "header" ? "none" : undefined,
                transition: props.presentation === "header" ? "none" : undefined,
                "clip-path": props.presentation === "header"
                  ? "inset(0 0 calc(100% - (100% + 1rem) * var(--outline-reveal, 0)) 0)"
                  : undefined,
                width: props.presentation === "floating" ? "min(24rem, calc(100vw - 2rem))" : undefined,
              } : undefined}
              onEscapeKeyDown={() => requestAnimationFrame(() => trigger?.focus({ preventScroll: true }))}
              class="pointer-events-auto z-50 flex origin-(--kb-popover-content-transform-origin) flex-col gap-2 frame-lg frame-p-2 border border-border bg-popover text-popover-foreground shadow-surface outline-none data-expanded:animate-in data-expanded:fade-in-0 data-expanded:zoom-in-98 data-expanded:duration-standard data-expanded:ease-ash data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-98 data-closed:duration-quick data-closed:ease-exit motion-reduce:zoom-in-100 motion-reduce:zoom-out-100"
            >
              <div
                ref={setBox}
                data-slot="outline-viewport"
                class={cn(
                  "min-h-0 overflow-y-auto overscroll-contain ps-1 pe-3 text-ui scrollbar-thin scroll-fade-y",
                  !props.presentation && "max-h-[min(24rem,60svh)]",
                )}
              >
                <OutlineList
                  items={props.items}
                  mode={variant()}
                  shape={props.track ?? "stepped"}
                  state={state}
                  ref={setList}
                  onSelect={(id) => {
                    state.select(id);
                    changeOpen(false);
                  }}
                />
              </div>
              <Show when={(props.backToTop ?? true) && scrolled()}>
                <div class="shrink-0 border-t border-border px-1 pt-2">
                  <BackToTop
                    visible
                    onClick={(e) => {
                      changeOpen(false);
                      scrollToTop(e);
                    }}
                  />
                </div>
              </Show>
            </KPopover.Content>
          </div>
        </KPopover.Portal>
      </KPopover>
    </nav>
  );
}

/** How far the page has been read, as a small ring. Decorative: the current section is in the label. */
function ProgressRing(props: { value: number }) {
  return (
    <svg data-slot="outline-progress" aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" class="shrink-0 -rotate-90">
      <circle cx="7" cy="7" r="5.5" class="stroke-border" stroke-width="2" />
      <circle
        cx="7"
        cy="7"
        r="5.5"
        class="stroke-foreground transition-[stroke-dashoffset] duration-quick ease-ash motion-reduce:transition-none"
        stroke-width="2"
        stroke-linecap="round"
        pathLength={1}
        stroke-dasharray="1"
        style={{ "stroke-dashoffset": String(1 - Math.max(0, Math.min(1, props.value))) }}
      />
    </svg>
  );
}
