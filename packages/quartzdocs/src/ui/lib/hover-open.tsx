import type { JSX } from "@solidjs/web";
import { createContext, onCleanup, useContext } from "solid-js";

/*
 * openOnHover for Popover, Menu and Menubar: the popup opens while the pointer rests on the trigger and
 * closes a moment after it leaves both trigger and popup. Mouse and pen only; touch and keyboard
 * still open it by press. A press on the trigger while it is hover-open pins it open: the press
 * that would toggle it closed is swallowed, and from then on only a press, Escape or a click
 * outside closes it, as if it had been opened by click.
 */

export type HoverOpenProps = {
  /** Open while the pointer rests on the trigger; close shortly after it leaves trigger and popup. A press pins it open. Default false. */
  openOnHover?: boolean;
  /** With `openOnHover`: how long the pointer rests on the trigger before it opens, in ms. Default 150. */
  openDelay?: number;
  /** With `openOnHover`: how long it stays after the pointer leaves trigger and popup, in ms. Default 300. */
  closeDelay?: number;
};

type PointerHandlers = {
  onPointerEnter: (e: PointerEvent) => void;
  onPointerLeave: (e: PointerEvent) => void;
};

export type HoverOpen = {
  /**
   * Wraps the overlay's setOpen: tells hover opens from pressed ones, and swallows the pinning
   * press. Returns false when it swallowed a close.
   */
  setOpen: (next: boolean) => boolean;
  /** Whether a press is keeping it open (hover no longer closes it). */
  pinned: () => boolean;
  /**
   * Opens it as pinned or as hover-open, e.g. when a menubar hands over from a sibling menu;
   * `returnTo` is where focus goes back to when a hover-open closes (default: where it is now).
   */
  open: (pinned: boolean, returnTo?: HTMLElement | null) => void;
  /** Where focus was when it opened on hover; it goes back there on close. */
  returnTo: () => HTMLElement | null;
  /** Whether it is open now. */
  isOpen: () => boolean;
  /**
   * Open because the pointer rests on it, not pinned by a press. Such a popup leaves focus where
   * it was: the user is only passing over, maybe typing elsewhere.
   */
  byHover: () => boolean;
  /** Records that it was opened some other way (a click, a key): hover no longer closes it. */
  pin: () => void;
  trigger: PointerHandlers & { onPointerDown: (e: PointerEvent) => void; onClick: (e: MouseEvent) => void };
  popup: PointerHandlers;
};

export function createHoverOpen(
  props: HoverOpenProps,
  isOpen: () => boolean,
  setOpen: (next: boolean) => void,
): HoverOpen {
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Opened by a press (or kept open by one): hover no longer closes it. */
  let pinned = false;
  /** Set while a hover timer opens it, so the open is not counted as a press. */
  let fromHover = false;
  /** The trigger press that pins a hover-open popup; the toggle it causes is swallowed. */
  let swallow = false;
  /** The last open came from hover (a controlled `open` never passes through here). */
  let hovered = false;
  /** Focus when it opened on hover. The pointer can pass focus to an item in the popup on its way. */
  let returnTo: HTMLElement | null = null;
  const focused = () => {
    const el = document.activeElement;
    return el instanceof HTMLElement && el !== document.body ? el : null;
  };

  const cancel = () => clearTimeout(timer);
  onCleanup(cancel);
  const on = (e: PointerEvent) => !!props.openOnHover && e.pointerType !== "touch";

  const openSoon = () => {
    cancel();
    if (isOpen()) return;
    timer = setTimeout(() => {
      // It was closed, so whatever pinned it before is over, however it closed (a menubar's
      // Escape closes the menu without telling the bar).
      pinned = false;
      fromHover = true;
      hovered = true;
      returnTo = focused();
      setOpen(true);
      fromHover = false;
    }, props.openDelay ?? 150);
  };
  const closeSoon = () => {
    cancel();
    if (!isOpen() || pinned) return;
    timer = setTimeout(() => setOpen(false), props.closeDelay ?? 300);
  };
  const press = () => {
    cancel();
    if (props.openOnHover && isOpen() && !pinned) {
      pinned = true;
      swallow = true;
    }
  };

  return {
    setOpen: (next) => {
      if (!next && swallow) {
        swallow = false;
        return false;
      }
      if (next) {
        pinned = !fromHover;
        if (!fromHover) hovered = false;
      }
      setOpen(next);
      return true;
    },
    pinned: () => pinned,
    returnTo: () => returnTo,
    isOpen,
    open: (asPinned, back) => {
      cancel();
      pinned = asPinned;
      hovered = !asPinned;
      returnTo = back === undefined ? focused() : back;
      setOpen(true);
    },
    byHover: () => hovered && !pinned,
    pin: () => {
      cancel();
      pinned = true;
      hovered = false;
    },
    trigger: {
      onPointerEnter: (e) => on(e) && openSoon(),
      onPointerLeave: (e) => on(e) && closeSoon(),
      // Menu triggers toggle on pointerdown, Popover triggers on click; whichever comes first pins.
      // Only a real press pins: a menubar opens its menus with a synthetic one.
      onPointerDown: (e) => e.isTrusted && e.pointerType !== "touch" && e.button === 0 && press(),
      onClick: () => {
        press();
        // The press may not toggle at all (a Menu trigger already acted on pointerdown).
        setTimeout(() => (swallow = false));
      },
    },
    popup: {
      onPointerEnter: (e) => on(e) && cancel(),
      onPointerLeave: (e) => on(e) && closeSoon(),
    },
  };
}

export const HoverOpenContext = createContext<HoverOpen | undefined>(undefined);

type Handler<E> = ((e: E) => void) | [(data: unknown, e: E) => void, unknown] | undefined;

/** Calls a user's handler (plain or Solid's bound [fn, data] form), then ours. */
export function chain<E>(user: () => unknown, ours: (e: E) => void) {
  return (e: E) => {
    // Read at event time, not while rendering, so a changed handler is picked up.
    const h = user() as Handler<E>;
    if (typeof h === "function") h(e);
    else if (Array.isArray(h)) h[0](h[1], e);
    ours(e);
  };
}

/**
 * The popup's pointer handlers, composed with the user's. Pass them as attributes (not a spread)
 * and omit the two from the rest props; without a hover-open root they only call the user's.
 */
export function useHoverPopup(props: { onPointerEnter?: unknown; onPointerLeave?: unknown; onCloseAutoFocus?: unknown; onFocusOut?: unknown }) {
  const hover = useContext(HoverOpenContext);
  const none = () => {};
  const restore = () => {
    const back = hover?.returnTo();
    if (back?.isConnected && document.activeElement !== back) back.focus({ preventScroll: true });
  };
  return {
    onPointerEnter: chain<PointerEvent>(() => props.onPointerEnter, hover ? hover.popup.onPointerEnter : none),
    onPointerLeave: chain<PointerEvent>(() => props.onPointerLeave, hover ? hover.popup.onPointerLeave : none),
    /**
     * A hover-open popup closing hands focus back to where it was (a field the user types in),
     * not to the trigger: the pointer may have focused an item in passing.
     */
    onCloseAutoFocus: chain<Event>(
      () => props.onCloseAutoFocus,
      (e) => {
        if (!hover?.byHover() || e.defaultPrevented) return;
        e.preventDefault();
        restore();
      },
    ),
    /**
     * Not every popup runs that hook (a menubar's menus never do): when a closed hover-open popup
     * drops focus to nowhere, as its focused item leaves the page, put it back too.
     */
    onFocusOut: chain<FocusEvent>(
      () => props.onFocusOut,
      (e) => {
        if (e.relatedTarget || !hover?.byHover() || hover.isOpen()) return;
        queueMicrotask(() => {
          const now = document.activeElement;
          if (!now || now === document.body) restore();
        });
      },
    ),
    /** Open by hover and not pinned: leave focus alone. */
    byHover: () => !!hover?.byHover(),
  };
}

/** Wraps a Kobalte trigger part so it reports pointer hover and presses to the hover-open root. */
export function withHoverTrigger<T>(Trigger: T): T {
  const C = Trigger as unknown as (props: Record<string, unknown>) => JSX.Element;
  return ((props: Record<string, unknown>) => {
    const hover = useContext(HoverOpenContext);
    if (!hover) return <C {...props} />;
    return (
      <C
        {...props}
        onPointerEnter={chain(() => props.onPointerEnter, hover.trigger.onPointerEnter)}
        onPointerLeave={chain(() => props.onPointerLeave, hover.trigger.onPointerLeave)}
        onPointerDown={chain(() => props.onPointerDown, hover.trigger.onPointerDown)}
        onClick={chain(() => props.onClick, hover.trigger.onClick)}
      />
    );
  }) as unknown as T;
}
