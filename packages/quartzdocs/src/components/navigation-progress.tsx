// A hairline bar along the top of the window while a client navigation is pending: the next page's
// code or data is loading. After AshlarUI's docs site (components/astro/NavigationProgress.astro).

import { useIsRouting } from "@solidjs/router";
import { createEffect } from "solid-js";
import { animate } from "motion";
import { DURATION, EASE_OUT, reducedMotion } from "../ui/lib/motion.ts";

/** Navigations that finish sooner never show the bar. */
const DELAY = 90;

/** Put once inside the Router's root layout. */
export function NavigationProgress() {
  const routing = useIsRouting();
  let bar!: HTMLDivElement;
  let animation: ReturnType<typeof animate> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;

  function start() {
    const id = ++generation;
    clearTimeout(timer);
    // A navigation that supersedes a visible one continues the bar instead of restarting it.
    timer = setTimeout(
      () => {
        if (id !== generation) return;
        animation?.stop();
        if (!animation) bar.style.transform = "scaleX(0)";
        animation = animate(
          bar,
          { opacity: 1, scaleX: reducedMotion() ? 1 : 0.94 },
          {
            opacity: { duration: DURATION.instant },
            // Creeps towards the end and never quite gets there until the page arrives.
            scaleX: { duration: reducedMotion() ? 0 : 4, ease: EASE_OUT },
          },
        );
      },
      animation ? 0 : DELAY,
    );
  }

  function complete() {
    clearTimeout(timer);
    const id = ++generation;
    if (!animation) return;
    animation.stop();
    animation = animate(
      bar,
      { scaleX: 1 },
      {
        duration: reducedMotion() ? 0 : DURATION.quick,
        ease: EASE_OUT,
        onComplete() {
          if (id !== generation) return;
          animation = animate(
            bar,
            { opacity: 0 },
            {
              duration: DURATION.quick,
              onComplete() {
                if (id === generation) animation = undefined;
              },
            },
          );
        },
      },
    );
  }

  createEffect(routing, (pending) => {
    if (pending) start();
    else complete();
  });

  return (
    <div
      ref={(el) => (bar = el)}
      aria-hidden="true"
      data-navigation-progress
      class="pointer-events-none fixed inset-x-0 top-0 z-100 h-0.5 origin-left bg-foreground opacity-0 rtl:origin-right"
    />
  );
}
