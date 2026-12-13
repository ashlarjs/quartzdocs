import type { JSX, ValidComponent } from "@solidjs/web";
import { reducedMotion } from "./motion";

/**
 * How Drawer and Bottom Sheet settle: one curve for opening, closing, snapping and the spring
 * back after a drag, so a panel always comes to rest the same way. Longer than a popup's
 * `standard`, because a panel travels much further. With reduced motion it only cuts.
 */
export const drawerMotion = () => ({
  transitionDuration: reducedMotion() ? 1 : 460,
  transitionEasing: "var(--ease-drawer)",
});

/** Scrim under a drawer; its opacity follows the drag, so it needs no animation of its own. */
export const drawerScrimClass = "fixed inset-0 z-50 bg-black/40 dark:bg-black/60";

/** The grab bar, a pill that widens under the pointer and darkens while held. */
export const drawerHandleClass =
  "relative mx-auto block h-1.5 w-10 shrink-0 cursor-grab touch-none rounded-full bg-fill-strong transition-[width,background-color] duration-standard ease-ash hover:w-12 hover:bg-muted-foreground/40 active:w-14 active:cursor-grabbing active:bg-muted-foreground/60 [&_[data-drawer-handle-hitarea]]:absolute [&_[data-drawer-handle-hitarea]]:top-1/2 [&_[data-drawer-handle-hitarea]]:left-1/2 [&_[data-drawer-handle-hitarea]]:size-11 [&_[data-drawer-handle-hitarea]]:-translate-1/2 data-[drawer-direction=left]:h-10 data-[drawer-direction=left]:w-1.5 data-[drawer-direction=right]:h-10 data-[drawer-direction=right]:w-1.5";

/** Trigger and Close render as any component through `as` (a Button, a link) and pass its props on. */
export type Polymorphic = (props: JSX.ButtonHTMLAttributes<HTMLButtonElement> & { as?: ValidComponent; [prop: string]: unknown }) => JSX.Element;
