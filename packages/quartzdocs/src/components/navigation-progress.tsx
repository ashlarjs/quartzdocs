// A quiet Blocks loading indicator while a client navigation is pending: the next page's code or
// data is loading. Sits in the open top-end corner below the header on desktop/tablet (clear of
// On this page and FloatingOutline), and tucks to the bottom-end corner on mobile so it never
// crowds the compact header or page title.

import { useIsRouting } from "@solidjs/router";
import { createEffect, createSignal, onCleanup } from "solid-js";
import { animate } from "motion";
import { Blocks } from "../ui/components/loading/blocks.tsx";
import { DURATION, EASE_OUT, FADE_REDUCED, reducedMotion } from "../ui/lib/motion.ts";

/** Navigations that finish sooner never show the indicator. */
const DELAY = 90;

/** Put once inside the Router's root layout. */
export function NavigationProgress() {
  const routing = useIsRouting();
  const [active, setActive] = createSignal(false, { ownedWrite: true });
  let badge!: HTMLDivElement;
  let animation: ReturnType<typeof animate> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;

  function start() {
    const id = ++generation;
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        if (id !== generation || !badge) return;
        setActive(true);
        animation?.cancel();
        animation = reducedMotion()
          ? animate(badge, { opacity: 1 }, FADE_REDUCED)
          : animate(
              badge,
              { opacity: [0, 1], transform: ["scale(0.86)", "scale(1)"] },
              { duration: DURATION.quick, ease: EASE_OUT },
            );
      },
      active() ? 0 : DELAY,
    );
  }

  function complete() {
    clearTimeout(timer);
    const id = ++generation;
    if (!active() || !badge) return;
    animation?.cancel();
    animation = reducedMotion()
      ? animate(
          badge,
          { opacity: 0 },
          {
            ...FADE_REDUCED,
            onComplete() {
              if (id !== generation) return;
              setActive(false);
              animation = undefined;
            },
          },
        )
      : animate(
          badge,
          { opacity: 0, transform: "scale(0.9)" },
          {
            duration: DURATION.quick,
            ease: EASE_OUT,
            onComplete() {
              if (id !== generation) return;
              setActive(false);
              animation = undefined;
            },
          },
        );
  }

  createEffect(routing, (pending) => {
    if (pending) start();
    else complete();
  });

  onCleanup(() => {
    clearTimeout(timer);
    animation?.cancel();
  });

  return (
    <div
      ref={(el) => (badge = el)}
      aria-hidden="true"
      data-navigation-progress
      data-active={active() ? "" : undefined}
      class="pointer-events-none fixed z-50 grid size-8 place-items-center rounded-xl bg-popover/90 text-foreground opacity-0 shadow-surface backdrop-blur-md max-md:end-4 max-md:bottom-4 md:end-4 md:top-16 xl:end-5"
    >
      <Blocks size={16} playState={active() ? "running" : "paused"} />
    </div>
  );
}
