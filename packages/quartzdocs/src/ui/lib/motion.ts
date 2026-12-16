import { animate } from "motion";

/**
 * Motion with restraint: quick springs that settle without bounce, and a plain
 * cross-fade (or nothing) under prefers-reduced-motion. Uses motion's vanilla
 * `animate`, which works with Solid 2 refs.
 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
/** Panels that travel a long way (drawer, sheet): fast start, a long soft landing. */
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as const;
/** Only for a pop: a small overshoot, never on movement across the screen. */
export const EASE_SPRING = [0.34, 1.56, 0.64, 1] as const;

/** Durations in seconds, matching the --duration-* tokens. Exits use the next step down. */
export const DURATION = {
  /** Hover and press colours, a pressed button's dip. */
  instant: 0.12,
  /** Fades, a chevron turning, a tooltip appearing. */
  quick: 0.16,
  /** Menus and popovers opening, a highlight gliding. */
  standard: 0.22,
  /** Larger morphs: a card moving, a panel resizing. */
  calm: 0.32,
  /** Whole lists entering, staggered 30–60ms per item. */
  slow: 0.42,
} as const;

/** Sliding thumbs and indicators (segmented controls, tabs). */
export const SPRING_THUMB = { type: "spring", stiffness: 500, damping: 40, mass: 0.6 } as const;
/** Calm, weightier no-overshoot glide for pill tabs and segmented controls (beUI feel). */
export const SPRING_TABS = { type: "spring", stiffness: 245, damping: 36, mass: 1.2 } as const;
/** Panels, popovers and layout shifts. */
export const SPRING_PANEL = { type: "spring", stiffness: 380, damping: 36, mass: 0.8 } as const;
/** Cross-fade used in place of movement when motion is reduced. */
export const FADE_REDUCED = { duration: 0.15 } as const;

export function reducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * Reports when `el` comes on screen or goes off it (with a margin, so motion is already running as
 * it scrolls in). Endless animations use it to stop costing frames where nobody can see them.
 * Returns the function that stops watching.
 */
export function watchVisible(el: Element, onChange: (visible: boolean) => void, margin = "160px 0px"): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  const io = new IntersectionObserver((entries) => onChange(entries.some((e) => e.isIntersecting)), { rootMargin: margin });
  io.observe(el);
  return () => io.disconnect();
}

/** Pauses endless Web Animations while `el` is off screen and resumes them where they left off. */
export function pauseOffscreen(el: Element, runs: () => Animation[]): () => void {
  return watchVisible(el, (visible) => {
    for (const r of runs()) visible ? r.play() : r.pause();
  });
}

/** Sync clipped foreground-inverted label overlays to an indicator element's live bounding box. */
export function syncIndicatorClips(container: HTMLElement | null, indicator: HTMLElement | null) {
  if (!container || !indicator) return;
  const labels = Array.from(container.querySelectorAll<HTMLElement>("[data-indicator-mask]"));
  if (!labels.length) return;
  const hidden = indicator.style.opacity === "0";
  if (hidden) {
    for (const label of labels) label.style.clipPath = "inset(0 100% 0 0)";
    return;
  }
  const pill = indicator.getBoundingClientRect();
  const clips = labels.map((label) => {
    const bounds = label.getBoundingClientRect();
    const left = Math.max(0, Math.min(bounds.width, pill.left - bounds.left));
    const right = Math.max(0, Math.min(bounds.width, bounds.right - pill.right));
    return left + right >= bounds.width - 0.5 ? "inset(0 100% 0 0)" : `inset(0 ${right}px 0 ${left}px)`;
  });
  labels.forEach((label, i) => {
    if (label.style.clipPath !== clips[i]) label.style.clipPath = clips[i];
  });
}

/** Resize once, then animate from the current visual box using only transforms. */
export function createIndicatorMotion(
  spring: { type: "spring"; stiffness: number; damping: number; mass: number } = SPRING_THUMB,
  onFrame?: () => void,
) {
  let animation: ReturnType<typeof animate> | undefined;
  let raf = 0;
  let lastBox: { x: number; y: number; width: number; height: number } | null = null;
  let animating = false;
  const stopRaf = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  const sameBox = (a: typeof lastBox, b: typeof lastBox) =>
    !!a && !!b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;

  return (el: HTMLElement, box: { x: number; y: number; width: number; height: number } | null, glide: boolean) => {
    // A layout snap (such as ResizeObserver's initial fire) to the exact same destination must not kill an in-flight spring.
    if (!glide && animating && sameBox(lastBox, box)) return;
    const from = glide && box && el.style.opacity === "1" ? el.getBoundingClientRect() : null;
    stopRaf();
    // Cancel rather than stop: motion's stop() commits mid-flight transforms onto inline styles and freezes the chip.
    animation?.cancel();
    animation = undefined;
    animating = false;
    lastBox = box ? { ...box } : null;
    if (!box || !box.width || !box.height) {
      el.style.opacity = "0";
      onFrame?.();
      return;
    }
    const { x, y, width, height } = box;
    const end = `translate(${x}px, ${y}px) scale(1, 1)`;
    Object.assign(el.style, {
      opacity: "1", transformOrigin: "0 0", transform: end, width: `${width}px`, height: `${height}px`,
    });
    if (!from?.width || !from.height) {
      onFrame?.();
      return;
    }
    if (reducedMotion()) {
      animating = true;
      const run = animate(el, { opacity: [0, 1] }, {
        ...FADE_REDUCED,
        onComplete: () => {
          if (animation !== run) return;
          animating = false;
          onFrame?.();
        },
      });
      animation = run;
      onFrame?.();
      return;
    }
    const to = el.getBoundingClientRect();
    if (!to.width || !to.height) {
      onFrame?.();
      return;
    }
    // Convert viewport deltas back to local pixels, including scaled preview frames.
    const dx = (from.left - to.left) * width / to.width;
    const dy = (from.top - to.top) * height / to.height;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(from.width - to.width) < 0.5 && Math.abs(from.height - to.height) < 0.5) {
      onFrame?.();
      return;
    }
    const start = `translate(${x + dx}px, ${y + dy}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    animating = true;
    const run = animate(el, { transform: [start, end] }, {
      ...spring,
      onComplete: () => {
        if (animation !== run) return;
        animating = false;
        stopRaf();
        el.style.transform = end;
        onFrame?.();
      },
    });
    animation = run;
    if (onFrame) {
      const tick = () => {
        onFrame();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      void run.finished.finally(() => {
        if (animation !== run) return;
        animating = false;
        stopRaf();
        onFrame();
      });
    } else {
      void run.finished.finally(() => {
        if (animation !== run) return;
        animating = false;
      });
    }
  };
}


/*
 * Enter and exit recipes for overlays, as Tailwind classes. One per kind of surface, so every
 * popup in the library opens and closes the same way. Entrances take `standard` time with the
 * decelerating `ash` curve; exits are a step faster on the accelerating `exit` curve, because
 * leaving should get out of the way. Scale origins come from each primitive's transform-origin
 * variable, so a popup grows from its trigger. Under reduced motion only the fade remains.
 *
 * Exits only play because overlay roots hold their content with `createOverlayState`.
 */
const reducedScale =
  "data-closed:pointer-events-none motion-reduce:data-expanded:[--tw-enter-scale:1] motion-reduce:data-expanded:[--tw-enter-translate-y:0] motion-reduce:data-expanded:[--tw-enter-translate-x:0] motion-reduce:data-closed:[--tw-exit-scale:1] motion-reduce:data-closed:[--tw-exit-translate-y:0] motion-reduce:data-closed:[--tw-exit-translate-x:0]";

/* `data-instant` (opened or closed from the keyboard) skips the animation. The travel toward the
   trigger is added by `trackPopupSide` (lib/glide.tsx) once the resolved side is known. */
const travel = "data-instant:animate-none";

/** Menus, popovers, select and combobox lists, hover cards, pickers. */
export const popupMotion = [
  "data-expanded:animate-in data-expanded:fade-in-0 data-expanded:zoom-in-94 data-expanded:duration-standard data-expanded:ease-ash",
  "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-97 data-closed:duration-instant data-closed:ease-exit",
  travel,
  reducedScale,
].join(" ");

/** Tooltips: quicker both ways, and smaller movement. */
export const tooltipMotion = [
  "data-expanded:animate-in data-expanded:fade-in-0 data-expanded:zoom-in-98 data-expanded:duration-quick data-expanded:ease-ash",
  "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-98 data-closed:duration-instant data-closed:ease-exit",
  reducedScale,
].join(" ");

/** Centred dialogs: rise a little as they scale in, sink back as they leave. */
export const dialogMotion = [
  "data-expanded:animate-in data-expanded:fade-in-0 data-expanded:zoom-in-96 data-expanded:slide-in-from-bottom-2 data-expanded:duration-standard data-expanded:ease-ash",
  "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-96 data-closed:slide-out-to-bottom-1 data-closed:duration-quick data-closed:ease-exit",
  reducedScale,
].join(" ");

/** A command palette: it answers a shortcut, so it pops in place, quick and without travel. Enters on
 * `data-entered`, which the palette sets a frame after mount so the mount's work can't eat it. */
export const paletteMotion = [
  "data-expanded:data-entered:animate-in data-expanded:data-entered:fade-in-0 data-expanded:data-entered:zoom-in-98 data-expanded:data-entered:duration-quick data-expanded:data-entered:ease-ash",
  "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-98 data-closed:duration-instant data-closed:ease-exit",
  reducedScale,
].join(" ");

/** The dimmed page behind a dialog. */
export const backdropMotion =
  "data-expanded:animate-in data-expanded:fade-in-0 data-expanded:duration-standard data-expanded:ease-ash data-closed:animate-out data-closed:fade-out-0 data-closed:duration-quick data-closed:ease-exit";

/**
 * A tag, chip or row on its way out (see `removeWithExit`): it shrinks and fades in place, quickly,
 * and stops taking the pointer. Under reduced motion it only fades.
 */
export const itemExitMotion =
  "data-closing:pointer-events-none data-closing:animate-out data-closing:fade-out-0 data-closing:zoom-out-90 data-closing:duration-quick data-closing:ease-exit motion-reduce:data-closing:[--tw-exit-scale:1]";

/** A full-width row on its way out: it fades with only a hint of shrink, since a wide row scaled far looks wrong. */
export const rowExitMotion =
  "data-closing:pointer-events-none data-closing:animate-out data-closing:fade-out-0 data-closing:zoom-out-98 data-closing:duration-quick data-closing:ease-exit motion-reduce:data-closing:[--tw-exit-scale:1]";
