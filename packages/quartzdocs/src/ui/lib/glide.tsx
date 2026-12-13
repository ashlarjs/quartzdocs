import { animate } from "motion";
import { onSettled } from "solid-js";
import { cn } from "./utils";
import { DURATION, EASE_OUT, FADE_REDUCED, reducedMotion } from "./motion";

/*
 * Input-aware motion. The same change moves differently depending on what caused it:
 * - pointer: things glide, because the eye follows the hand;
 * - keyboard: things jump, because a spring only trails behind fast arrowing, and a popup opened
 *   from the keyboard appears at once;
 * - reduced motion: positions jump and only opacity fades.
 */

type Input = "pointer" | "keyboard";
let lastInput: Input = "pointer";
let escapeAt = -Infinity;
let listening = false;

function listen() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  const opts = { capture: true, passive: true } as const;
  document.addEventListener(
    "keydown",
    (e) => {
      lastInput = "keyboard";
      if (e.key === "Escape") escapeAt = performance.now();
    },
    opts,
  );
  document.addEventListener("pointerdown", () => (lastInput = "pointer"), opts);
  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "touch") lastInput = "pointer";
    },
    opts,
  );
}

/** True when the last thing the person did was press a key. */
export function fromKeyboard(): boolean {
  listen();
  return lastInput === "keyboard";
}
listen();

export type Box = { x: number; y: number; width: number; height: number };

/**
 * An element's box inside a positioned container, from layout offsets: unlike
 * `getBoundingClientRect`, it ignores transforms, so a popup still scaling in measures true.
 * Scroll offsets of scrollers between the two are taken off; the container's own scroll is not,
 * as a surface inside it scrolls with the rows.
 */
export function boxIn(el: HTMLElement, container: HTMLElement): Box {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== container) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent = node.offsetParent as HTMLElement | null;
    // offsetParent skips to the container when nothing between is positioned.
    if (parent && parent !== container && !container.contains(parent)) break;
    node = parent;
  }
  for (let p = el.parentElement; p && p !== container; p = p.parentElement) {
    x -= p.scrollLeft;
    y -= p.scrollTop;
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight };
}

const running = new WeakMap<HTMLElement, Animation>();
const fades = new WeakMap<HTMLElement, Animation>();
const GLIDE_MS = 280;
const EASE_OUT_CSS = "cubic-bezier(0.22, 1, 0.36, 1)";

function place(el: HTMLElement, to: Box) {
  el.style.transform = `translate(${to.x}px, ${to.y}px)`;
  el.style.width = `${to.width}px`;
  el.style.height = `${to.height}px`;
}

function fade(el: HTMLElement, opacity: number) {
  const from = getComputedStyle(el).opacity;
  fades.get(el)?.cancel();
  el.style.opacity = String(opacity);
  if (from === String(opacity)) return;
  fades.set(el, el.animate([{ opacity: from }, { opacity }], { duration: reducedMotion() ? FADE_REDUCED.duration * 1000 : DURATION.instant * 1000, easing: EASE_OUT_CSS }));
}

/**
 * Moves one shared surface (a highlight, indicator or thumb) to a box.
 * - `appear`: it was hidden, so it snaps into place and fades in.
 * - `jump`: it snaps (keyboard sweeps, layout shifts).
 * - `glide`: it eases there from wherever it is on screen right now, so a move that interrupts
 *   another carries on from the current spot, with no leftover velocity to overshoot.
 * Under reduced motion every move is a jump. Plain WAAPI, so the final place is also the inline
 * style and nothing has to keep running.
 */
export function moveSurface(el: HTMLElement, to: Box, how: "appear" | "jump" | "glide") {
  if (how === "appear") {
    running.get(el)?.cancel();
    place(el, to);
    fade(el, 1);
    return;
  }
  if (el.style.opacity !== "1") fade(el, 1);
  if (how === "jump" || reducedMotion()) {
    running.get(el)?.cancel();
    place(el, to);
    return;
  }
  const cs = getComputedStyle(el);
  const from = { transform: cs.transform === "none" ? "translate(0px, 0px)" : cs.transform, width: cs.width, height: cs.height };
  running.get(el)?.cancel();
  place(el, to);
  running.set(el, el.animate([from, { transform: el.style.transform, width: el.style.width, height: el.style.height }], { duration: GLIDE_MS, easing: EASE_OUT_CSS }));
}

/** Fades a shared surface out where it stands. */
export function hideSurface(el: HTMLElement) {
  fade(el, 0);
}

/**
 * One highlight for a whole list (menu, listbox, command list): it follows the item carrying
 * `data-highlighted`, gliding under the pointer and jumping with the arrow keys. `list` may be the
 * scroller or a positioned parent of it; it must isolate a stacking context (`relative isolate`),
 * and the surface sits at `-z-10`.
 * Returns a cleanup.
 *
 * `tone` reads an item and returns a value for the surface's `data-tone` (e.g. destructive).
 */
export function trackHighlight(list: HTMLElement, surface: HTMLElement, tone?: (item: HTMLElement) => string | undefined) {
  let shown = false;
  let hideTimer: number | undefined;

  const ownItem = (el: Element) => el.closest('[role="menu"],[role="listbox"]') === list || !list.matches('[role="menu"],[role="listbox"]');

  const sync = (force?: "jump") => {
    const item = [...list.querySelectorAll<HTMLElement>("[data-highlighted]")].find(ownItem);
    if (!item) {
      // A short grace period, so crossing a separator or gap doesn't blink the surface.
      if (shown && hideTimer === undefined) {
        hideTimer = window.setTimeout(() => {
          hideTimer = undefined;
          shown = false;
          hideSurface(surface);
        }, 60);
      }
      return;
    }
    window.clearTimeout(hideTimer);
    hideTimer = undefined;
    const t = tone?.(item);
    if (t) surface.dataset.tone = t;
    else delete surface.dataset.tone;
    moveSurface(surface, boxIn(item, list), !shown ? "appear" : force ?? (fromKeyboard() ? "jump" : "glide"));
    shown = true;
  };

  const mo = new MutationObserver(() => sync());
  mo.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-highlighted"] });
  // When the rows scroll inside an inner listbox, the surface follows at once.
  const onScroll = () => shown && sync("jump");
  list.addEventListener("scroll", onScroll, { capture: true, passive: true });
  // A popup takes its final width (e.g. the trigger's) after it first lays out; snap to the new size.
  const ro = new ResizeObserver(() => shown && sync("jump"));
  ro.observe(list);
  for (const child of list.children) ro.observe(child);
  sync();
  return () => {
    mo.disconnect();
    ro.disconnect();
    list.removeEventListener("scroll", onScroll, { capture: true });
    window.clearTimeout(hideTimer);
  };
}

/**
 * One surface for a whole group that travels to the selected part (a radio's dot, a toggle's
 * fill, the current page): `target` finds the element whose box the surface takes, and `attrs`
 * are the attributes whose changes mean the selection moved. A selection change always glides,
 * from the keyboard too, because it is a single move rather than a sweep. Returns a cleanup.
 */
export function trackSelected(root: HTMLElement, surface: HTMLElement, target: () => HTMLElement | null | undefined, attrs: string[]) {
  let shown = false;
  const sync = (how?: "jump") => {
    const el = target();
    if (!el) {
      if (shown) hideSurface(surface);
      shown = false;
      return;
    }
    moveSurface(surface, boxIn(el, root), !shown ? "appear" : how ?? "glide");
    shown = true;
  };
  const mo = new MutationObserver(() => sync());
  // childList too: a list that re-renders its items brings the selected one in already marked.
  mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: attrs });
  // Layout shifts (fonts, wrapping, resizes) snap; only selection changes travel.
  const ro = new ResizeObserver(() => shown && sync("jump"));
  ro.observe(root);
  sync();
  return () => {
    mo.disconnect();
    ro.disconnect();
  };
}

/**
 * Popper popups (menus, popovers, listboxes, tooltips) grow out of their trigger: they scale up from
 * the trigger-side origin and travel a few pixels away from it. Kobalte only exposes the resolved
 * side as a transform origin on the positioner, so this mirrors it onto the content as `data-side`
 * (bottom, top, left or right), which `popupMotion` reads. It also marks a popup opened from the
 * keyboard `data-instant`, which skips the entrance. Returns a cleanup.
 */
export function trackPopupSide(content: HTMLElement) {
  const positioner = content.closest<HTMLElement>("[data-popper-positioner]");
  // The travel runs on the separate `translate` property, so it adds to the scale and fade that
  // `popupMotion` plays on `transform` instead of fighting them.
  const offset = (side: string, px: number) =>
    side === "bottom" ? `0 ${-px}px` : side === "top" ? `0 ${px}px` : side === "right" ? `${-px}px 0` : `${px}px 0`;
  // A menu can reverse while it is still entering. Both directions own the
  // same two properties so dismissal starts at the painted frame.
  const menu = content.dataset.slot === "menu-content";
  let panel: ReturnType<typeof animate> | undefined;
  function moveMenu(open: boolean) {
    const side = content.dataset.side ?? "bottom";
    const shift = offset(side, open ? 6 : 4).replace(" ", ", ");
    const rest = "translate(0px, 0px) scale(1)";
    const folded = `translate(${shift}) scale(${open ? .975 : .985})`;
    const instant = reducedMotion() || (open && fromKeyboard());
    const style = getComputedStyle(content);
    const opacity = panel ? Number(style.opacity) : open ? 0 : 1;
    const transform = panel ? style.transform : open ? folded : rest;
    panel?.stop();
    panel = animate(content, {
      opacity: [opacity, open ? 1 : 0],
      transform: [transform, open ? rest : folded],
    }, {
      duration: instant ? 0 : open ? DURATION.standard : DURATION.quick,
      ease: open ? EASE_OUT : [.32, 0, .48, 1],
    });
  }
  let travelled = false;
  const travel = () => {
    if (menu) return;
    const side = content.dataset.side;
    if (!side || travelled || content.dataset.instant !== undefined || reducedMotion() || !content.hasAttribute("data-expanded")) return;
    travelled = true;
    content.animate([{ translate: offset(side, 6) }, { translate: "0 0" }], { duration: DURATION.standard * 1000, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  };
  // Leave a little way back toward the trigger, inside the exit's time.
  const leave = () => {
    const side = content.dataset.side;
    if (!side || content.dataset.instant !== undefined || reducedMotion()) return;
    content.animate([{ translate: "0 0" }, { translate: offset(side, 3) }], { duration: DURATION.instant * 1000, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
  };
  // Decided on each open: content held through an exit can be opened again.
  const state = () => {
    if (menu) return moveMenu(content.hasAttribute("data-expanded"));
    if (content.hasAttribute("data-closed")) {
      // Escape closes the whole stack at once (a submenu too), as the keyboard asked for it.
      if (performance.now() - escapeAt < 100) content.dataset.instant = "";
      return leave();
    }
    if (!content.hasAttribute("data-expanded")) return;
    travelled = false;
    if (fromKeyboard()) content.dataset.instant = "";
    else delete content.dataset.instant;
    travel();
  };
  const read = () => {
    const origin = positioner?.style.getPropertyValue("--kb-popper-content-transform-origin").trim() ?? "";
    const first = origin.split(" ")[0];
    // The origin names the edge nearest the trigger, so the popup sits on the opposite side.
    const side = first === "top" ? "bottom" : first === "bottom" ? "top" : first === "left" ? "right" : first === "right" ? "left" : "";
    if (!side) return;
    if (content.dataset.side !== side) content.dataset.side = side;
    travel();
  };
  read();
  state();
  const states = new MutationObserver(state);
  states.observe(content, { attributes: true, attributeFilter: ["data-expanded", "data-closed"] });
  const sides = new MutationObserver(read);
  if (positioner) sides.observe(positioner, { attributes: true, attributeFilter: ["style"] });
  return () => {
    panel?.stop();
    states.disconnect();
    sides.disconnect();
  };
}

/**
 * Drop-in motion for a popper popup: place it first inside the content. It mirrors the resolved
 * side for `popupMotion` (`trackPopupSide`) and, with `highlight`, renders the one gliding
 * highlight for a menu or listbox (`trackHighlight`). The content needs `relative isolate`.
 */
export function PopupGlide(props: { highlight?: boolean; class?: string }) {
  let el!: HTMLSpanElement;
  onSettled(() => {
    const panel = el.parentElement;
    if (!panel) return;
    // Rows read this to hand their own highlight fill to the gliding surface.
    if (props.highlight) panel.dataset.glide = "";
    const side = trackPopupSide(panel);
    const highlight = props.highlight
      ? trackHighlight(panel, el, (item) => (item.dataset.variant === "destructive" ? "destructive" : undefined))
      : undefined;
    return () => {
      side();
      highlight?.();
    };
  });
  return (
    <span
      ref={el}
      aria-hidden="true"
      data-slot="popup-highlight"
      class={
        props.highlight
          ? cn("pointer-events-none absolute top-0 left-0 -z-10 rounded-inner bg-secondary opacity-0 data-[tone=destructive]:bg-destructive/8", props.class)
          : "hidden"
      }
    />
  );
}
