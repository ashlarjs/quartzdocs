import { Drawer as D } from "@sinhong2011/solid-drawer";
import type { JSX } from "@solidjs/web";
import { Show, omit } from "solid-js";
import { XIcon } from "../icons";
import { drawerMotion, drawerScrimClass, type Polymorphic } from "../lib/drawer-motion";
import { cn } from "../lib/utils";
import { useLabels } from "./locale-provider";

export type DrawerSide = "left" | "right" | "top" | "bottom";

export type DrawerProps = {
  children: JSX.Element;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Edge the panel slides in from. Default "right". */
  side?: DrawerSide;
  /** Scrim, focus held inside, page pinned. `false` leaves the page live. Default true. */
  modal?: boolean;
  /** Allow a drag, Esc or a press outside to close it. Default true. */
  dismissible?: boolean;
  /** Draw the element marked `data-drawer-wrapper` back behind the drawer, as phones do. */
  scaleBackground?: boolean;
};

/**
 * A panel over the page that slides in from an edge. It follows a drag and settles where it is
 * thrown: let go past a quarter of the way, or flick it, and it closes; otherwise it springs back.
 */
export function Drawer(props: DrawerProps) {
  const motion = drawerMotion();
  return (
    <D.Root
      open={props.open}
      defaultOpen={props.defaultOpen}
      onOpenChange={props.onOpenChange}
      direction={props.side ?? "right"}
      modal={props.modal}
      dismissible={props.dismissible}
      shouldScaleBackground={props.scaleBackground}
      setBackgroundColorOnScale={false}
      transitionDuration={motion.transitionDuration}
      transitionEasing={motion.transitionEasing}
    >
      {props.children}
    </D.Root>
  );
}

/** A drawer opened from inside another: the outer one draws back as this one opens. */
export function DrawerNested(props: DrawerProps) {
  const motion = drawerMotion();
  return (
    <D.NestedRoot
      open={props.open}
      defaultOpen={props.defaultOpen}
      onOpenChange={props.onOpenChange}
      direction={props.side ?? "right"}
      modal={props.modal}
      dismissible={props.dismissible}
      transitionDuration={motion.transitionDuration}
      transitionEasing={motion.transitionEasing}
    >
      {props.children}
    </D.NestedRoot>
  );
}

export const DrawerTrigger = D.Trigger as Polymorphic;
export const DrawerClose = D.Close as Polymorphic;

export type DrawerContentProps = JSX.HTMLAttributes<HTMLDivElement> & {
  /** Show the close button in the top corner. Default true. */
  showClose?: boolean;
  /** Accessible name of the close button. Default "Close". */
  closeLabel?: string;
};

/*
 * The part that moves is a transparent strip along the edge, and the panel floats inside it with
 * an 8px gutter. Closed, the strip sits one full length past the edge, so nothing of the panel or
 * its shadow is left showing; the gutter travels with it, so the panel never touches the edge.
 */
export function DrawerContent(props: DrawerContentProps) {
  const labels = useLabels("drawer");
  const rest = omit(props, "class", "children", "showClose", "closeLabel");
  return (
    <D.Portal>
      <D.Overlay data-slot="drawer-backdrop" class={drawerScrimClass} />
      <D.Content
        data-slot="drawer"
        class={cn(
          "group/drawer fixed z-50 flex p-2 outline-none",
          "data-[drawer-direction=left]:inset-y-0 data-[drawer-direction=left]:left-0",
          "data-[drawer-direction=right]:inset-y-0 data-[drawer-direction=right]:right-0",
          "data-[drawer-direction=top]:inset-x-0 data-[drawer-direction=top]:top-0 data-[drawer-direction=top]:justify-center",
          "data-[drawer-direction=bottom]:inset-x-0 data-[drawer-direction=bottom]:bottom-0 data-[drawer-direction=bottom]:justify-center",
        )}
      >
        <div
          data-slot="drawer-content"
          class={cn(
            "relative flex flex-col overflow-hidden rounded-3xl border border-border bg-popover text-popover-foreground shadow-xl",
            "group-data-[drawer-direction=left]/drawer:w-[min(24rem,calc(100vw-1rem))] group-data-[drawer-direction=right]/drawer:w-[min(24rem,calc(100vw-1rem))]",
            "group-data-[drawer-direction=top]/drawer:max-h-[80dvh] group-data-[drawer-direction=top]/drawer:w-full group-data-[drawer-direction=top]/drawer:max-w-xl",
            "group-data-[drawer-direction=bottom]/drawer:max-h-[80dvh] group-data-[drawer-direction=bottom]/drawer:w-full group-data-[drawer-direction=bottom]/drawer:max-w-xl",
            props.class,
          )}
          {...rest}
        >
          {props.children}
          <Show when={props.showClose !== false}>
            <D.Close
              data-slot="drawer-close"
              aria-label={props.closeLabel ?? labels().close}
              class="absolute end-4 top-4 inline-flex size-8 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors duration-instant outline-none hover:bg-fill-hover hover:text-foreground focus-key:focus-border"
            >
              <XIcon size={16} />
            </D.Close>
          </Show>
        </div>
      </D.Content>
    </D.Portal>
  );
}

export function DrawerHeader(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="drawer-header" class={cn("flex flex-col gap-1.5 px-6 pt-6 pe-14 pb-4", props.class)} {...rest} />;
}

/** The scrolling middle. It takes vertical touches back from the drawer, which claims drags. */
export function DrawerBody(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="drawer-body" class={cn("min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-6 pb-6 text-ui", props.class)} {...rest} />;
}

export function DrawerFooter(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="drawer-footer" class={cn("mt-auto flex items-center justify-end gap-2 border-t border-border px-6 py-4", props.class)} {...rest} />;
}

export function DrawerTitle(props: JSX.HTMLAttributes<HTMLHeadingElement>) {
  const rest = omit(props, "class");
  return <D.Title data-slot="drawer-title" class={cn("font-heading text-lg leading-snug font-semibold icon-bold", props.class)} {...rest} />;
}

export function DrawerDescription(props: JSX.HTMLAttributes<HTMLParagraphElement>) {
  const rest = omit(props, "class");
  return <D.Description data-slot="drawer-description" class={cn("text-ui leading-relaxed text-muted-foreground", props.class)} {...rest} />;
}
