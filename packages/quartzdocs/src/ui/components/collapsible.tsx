import { Collapsible as KCollapsible, useCollapsibleContext } from "@kobalte/core/collapsible";
import type { JSX } from "@solidjs/web";
import { Show, createContext, createEffect, createMemo, createSignal, omit, untrack, useContext } from "solid-js";
import { ChevronDownIcon } from "../icons";
import { createExitHold } from "../lib/presence";
import { cn, type KobalteAttrs } from "../lib/utils";

/*
 * A row that shows and hides one panel. Kobalte owns the state, ids and keyboard; the panel
 * reveals with a short height animation and a soft content fade, and snaps under reduced motion.
 */

export type CollapsibleProps = KobalteAttrs<Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange">> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  /** Keep the panel in the DOM while closed. */
  forceMount?: boolean;
};

/** True once the collapsible's open state has changed since mount: a panel that starts open is already there and does not animate in on load. */
const CollapsibleAnimatedContext = createContext<() => boolean>(() => true);

export function useCollapsibleAnimated(): () => boolean {
  return useContext(CollapsibleAnimatedContext);
}

export function Collapsible(props: CollapsibleProps) {
  const rest = omit(props, "class", "children", "forceMount");
  const [exiting, setExiting] = createSignal(false, { ownedWrite: true });
  return (
    <KCollapsible data-slot="collapsible" class={cn("flex flex-col", props.class)} forceMount={!!props.forceMount || exiting()} {...rest}>
      <CollapsibleExitHold onExiting={setExiting}>{props.children}</CollapsibleExitHold>
    </KCollapsible>
  );
}

/**
 * Kobalte drops a closed panel in the frame it closes, before its exit can play. Placed inside a
 * collapsible root (an Accordion item or SidebarNavSection is one), this reports when the panel is
 * closing so the root can keep it mounted with `forceMount` until its exit animation finishes, and
 * tracks whether the open state has changed since mount so initially-open panels skip their enter
 * animation on page load.
 */
export function CollapsibleExitHold(props: { onExiting: (exiting: boolean) => void; children?: JSX.Element }) {
  const ctx = useCollapsibleContext();
  const exiting = createExitHold(() => ctx.isOpen());
  createEffect(exiting, (value) => {
    props.onExiting(value);
  });
  const initial = untrack(() => ctx.isOpen());
  const animated = createMemo<boolean>((prev) => Boolean(prev) || ctx.isOpen() !== initial);
  return <CollapsibleAnimatedContext value={animated}>{props.children}</CollapsibleAnimatedContext>;
}

export type CollapsibleTriggerProps = KobalteAttrs<Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "disabled" | "type" | "tabindex">> & {
  /** Show the rotating chevron at the end. Default true. */
  chevron?: boolean;
};

const triggerClass =
  "group/collapsible-trigger inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg px-3 text-ui font-medium text-foreground transition-colors duration-quick ease-out outline-none select-none hover:bg-accent focus-key:focus-border data-disabled:pointer-events-none data-disabled:opacity-50 data-expanded:bg-muted/60 [&_svg]:size-4 [&_svg]:shrink-0";

/** Static disclosures keep anchors, browser find and keyboard toggling available before hydration. */
export function NativeCollapsible(props: JSX.IntrinsicElements["details"] & {
  trigger: JSX.Element;
  triggerClass?: string;
  panelClass?: string;
}) {
  const rest = omit(props, "class", "children", "trigger", "triggerClass", "panelClass");
  return (
    <details
      data-slot="collapsible"
      class={cn(
        "group/disclosure [&::details-content]:overflow-clip motion-safe:[interpolate-size:allow-keywords]",
        "motion-safe:[&::details-content]:transition-[height,opacity,content-visibility] motion-safe:[&::details-content]:transition-discrete motion-safe:[&::details-content]:duration-standard motion-safe:[&::details-content]:ease-ash",
        "[&:not([open])::details-content]:h-0 [&:not([open])::details-content]:opacity-0",
        props.class,
      )}
      {...rest}
    >
      <summary data-slot="collapsible-trigger" class={cn(triggerClass, "flex list-none [&::-webkit-details-marker]:hidden", props.triggerClass)}>
        {props.trigger}
      </summary>
      <div data-slot="collapsible-panel" class={props.panelClass}>{props.children}</div>
    </details>
  );
}

/** Trigger row with a chevron that turns when open. Pass `chevron={false}` for a custom trigger. */
export function CollapsibleTrigger(props: CollapsibleTriggerProps) {
  const rest = omit(props, "class", "children", "chevron");
  return (
    <KCollapsible.Trigger
      data-slot="collapsible-trigger"
      class={cn(
        triggerClass,
        props.class,
      )}
      {...rest}
    >
      {props.children}
      <Show when={props.chevron !== false}>
        <ChevronDownIcon
          data-slot="collapsible-chevron"
          class="ms-auto text-muted-foreground transition-transform duration-quick ease-out group-data-expanded/collapsible-trigger:rotate-180 motion-reduce:transition-none"
        />
      </Show>
    </KCollapsible.Trigger>
  );
}

export type CollapsiblePanelProps = KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>> & {
  /** Turns prose styles back on for this panel's content inside a `typeset` container. */
  typeset?: boolean | "docs" | "reading" | "chat";
};

/** The panel. Height animates from 0 to its measured size; the content fades and lifts in. */
export function CollapsiblePanel(props: CollapsiblePanelProps) {
  const rest = omit(props, "class", "children", "typeset");
  const animated = useCollapsibleAnimated();
  return (
    <KCollapsible.Content
      data-slot="collapsible-panel"
      class={cn(
        "group/collapsible-panel overflow-hidden data-closed:animate-collapsible-up data-closed:duration-standard data-closed:ease-exit data-closed:fill-mode-forwards motion-reduce:animate-none",
        // A panel that is already open when the page loads skips its enter animation.
        animated() && "data-expanded:animate-collapsible-down data-expanded:duration-standard data-expanded:ease-ash",
        props.class,
      )}
      {...rest}
    >
      <div
        data-slot="collapsible-content"
        data-typeset={props.typeset === true ? "" : props.typeset || undefined}
        class={cn(
          "group-data-closed/collapsible-panel:animate-out group-data-closed/collapsible-panel:fade-out-0 group-data-closed/collapsible-panel:slide-out-to-top-1 group-data-closed/collapsible-panel:fill-mode-forwards duration-standard motion-reduce:animate-none",
          animated() && "group-data-expanded/collapsible-panel:animate-reveal",
        )}
      >
        {props.children}
      </div>
    </KCollapsible.Content>
  );
}
