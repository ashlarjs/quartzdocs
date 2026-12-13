import { createEffect, createMemo, createSignal, flush, latest } from "solid-js";
import { reducedMotion } from "./motion";

/*
 * Exit animations for Kobalte overlays.
 *
 * Kobalte 2 unmounts an overlay's content the moment it closes (its presence runs with a zero
 * transition), so `data-closed:animate-out` classes never get a frame to play. Every overlay root
 * in this library goes through `createOverlayState` instead: it owns the open state and keeps the
 * root's `forceMount` on from the moment it closes until the closing parts' animations finish.
 * While held, the content carries `data-closed`, which is what the exit recipes in `motion.ts`
 * animate. Under reduced motion the recipes run no animation, so nothing is held.
 */

/** The longest an exit may hold the content, in ms, in case an animation never reports back. */
const MAX_EXIT = 600;

/**
 * Resolves when every animation on an element marked `data-closed` (or `data-closing`) has
 * finished. Waits two frames first so the closed state has been painted and its animation started.
 */
export function exitsSettled(): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const cap = window.setTimeout(finish, MAX_EXIT);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const leaving = document.getAnimations().filter((a) => {
          const t = (a.effect as KeyframeEffect | null)?.target;
          // CSS transitions are state changes (a trigger's hover fill, a press dip), not exits.
          if (typeof CSSTransition !== "undefined" && a instanceof CSSTransition) return false;
          return t instanceof Element && t.closest("[data-closed],[data-closing]") !== null && a.playState !== "finished";
        });
        Promise.all(leaving.map((a) => a.finished.catch(() => undefined))).then(() => {
          window.clearTimeout(cap);
          finish();
        });
      }),
    );
  });
}

export type OverlayStateProps = {
  open?: boolean;
  defaultOpen?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onOpenChange?: (open: boolean, ...extra: any[]) => void;
  /** Keep the content mounted while closed, e.g. for your own animation library. */
  forceMount?: boolean;
};

export type OverlayState = {
  /** Pass to the Kobalte root's `open`. */
  open: () => boolean;
  /** Pass to the Kobalte root's `onOpenChange`. */
  setOpen: (open: boolean, ...extra: unknown[]) => void;
  /** Pass to the Kobalte root's `forceMount`: true while an exit animation plays. */
  forceMount: () => boolean;
  /** True from close until the exit animation ends. */
  exiting: () => boolean;
};

/**
 * True from the moment `open` turns false until the exit animations it started have finished.
 *
 * Derived in the same flush as `open` (a memo, not an effect writing a signal), so the frame that
 * closes the overlay already keeps it mounted: Kobalte never sees `open` false with the hold off.
 * Only the end of the exit is written later, when the animations report back.
 */
export function createExitHold(open: () => boolean): () => boolean {
  // Each close gets an id; `finished` is the newest close whose exit has played out.
  const phase = createMemo<{ open: boolean; close: number }>((prev) => {
    const isOpen = open();
    const close = prev?.close ?? 0;
    if (isOpen) return prev?.open ? prev : { open: true, close };
    if (prev?.open) return { open: false, close: close + 1 };
    return prev ?? { open: false, close: 0 };
  });
  const [finished, setFinished] = createSignal(0, { ownedWrite: true });

  createEffect(phase, ({ open: isOpen, close }) => {
    if (isOpen || close === 0) return;
    void exitsSettled().then(() => setFinished((n) => Math.max(n, close)));
  });

  return () => {
    const { open: isOpen, close } = phase();
    return !isOpen && close > finished();
  };
}

/** Open state for an overlay root, with its content held mounted through the exit animation. */
export function createOverlayState(props: OverlayStateProps): OverlayState {
  const [own, setOwn] = createSignal(props.defaultOpen ?? false, { ownedWrite: true });
  // `latest`: when the event that opens or closes the overlay also starts async work (a link
  // click that loads a lazy route), that work holds every write of the event, this one included.
  // The overlay answers the click at once instead of waiting for the app's data (SILENT_HOLD).
  const open = () => props.open ?? latest(own);
  const exiting = createExitHold(open);

  return {
    open,
    setOpen: (next, ...extra) => {
      setOwn(next);
      props.onOpenChange?.(next, ...extra);
    },
    forceMount: () => !!props.forceMount || exiting(),
    exiting,
  };
}

/** How long neighbours take to glide into the gap a removed item leaves, in ms. */
const CLOSE_GAP_MS = 260;

/**
 * Removes one item of a list (a tag, a chip, a file row) with motion. The item is marked
 * `data-closing`, which plays `itemExitMotion`; once that has finished, `remove` runs, and the
 * items that shift to fill the gap glide there instead of jumping. Calling it again for an item
 * already on its way out does nothing.
 *
 * `remove` should update the list's state; the DOM change is flushed before anything is measured,
 * so the glide starts in the same frame as the removal.
 */
export async function removeWithExit(el: HTMLElement | null | undefined, remove: () => void): Promise<void> {
  if (!el?.isConnected || reducedMotion()) {
    remove();
    return;
  }
  if (el.hasAttribute("data-closing")) return;
  el.setAttribute("data-closing", "");
  await exitsSettled();
  const parent = el.parentElement;
  const siblings = parent ? (Array.from(parent.children).filter((c) => c !== el) as HTMLElement[]) : [];
  const before = new Map(siblings.map((s) => [s, s.getBoundingClientRect()]));
  remove();
  flush();
  // The item may survive the update if the owner kept it; give it back its normal state.
  if (el.isConnected) el.removeAttribute("data-closing");
  for (const [s, from] of before) {
    if (!s.isConnected) continue;
    const to = s.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    s.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], {
      duration: CLOSE_GAP_MS,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  }
}
