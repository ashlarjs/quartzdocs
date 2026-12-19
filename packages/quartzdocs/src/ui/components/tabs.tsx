import { Tabs as KTabs, useTabsContext } from "@kobalte/core/tabs";
import type { JSX } from "@solidjs/web";
import { createContext, createEffect, createSignal, omit, onSettled, Show, untrack, useContext } from "solid-js";
import { cva, type VariantProps } from "class-variance-authority";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";
import { cn, type KobalteAttrs } from "../lib/utils";
import { createIndicatorMotion, SPRING_TABS, syncIndicatorClips } from "../lib/motion";

/*
 * Switch between panels of related content in one place.
 *
 *   <Tabs defaultValue="account">
 *     <TabsList>
 *       <TabsTab value="account">Account</TabsTab>
 *       <TabsTab value="billing">Billing</TabsTab>
 *     </TabsList>
 *     <TabsPanel value="account">…</TabsPanel>
 *   </Tabs>
 *
 * `default`: a flat grey track with one raised chip that slides to the active tab and resizes;
 * outer heights match Button (xs 24, sm 28, default 32, lg 36). The track is a frame on the control
 * radius, so the chip stays concentric with it at every radius preset.
 * `underline`: tabs on a hairline with a sliding 2px bar. `ghost`: no well and no line, a soft chip
 * glides to the active tab and its label's ink follows the chip, for tab rows inside another frame. A horizontal row that runs out of room
 * scrolls sideways with faded edges. Give icon-only tabs an `aria-label` and the `iconOnly` prop.
 */

export const tabsListVariants = cva(
  "relative z-0 inline-flex w-fit max-w-full shrink-0 items-center data-[orientation=horizontal]:overflow-x-auto data-[orientation=horizontal]:overscroll-x-contain data-[orientation=horizontal]:scrollbar-none data-[orientation=horizontal]:scroll-fade-x data-[orientation=vertical]:h-fit data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch",
  {
    variants: {
      variant: {
        default: "gap-0.5 rounded-full bg-well p-1 dark:bg-fill-hover",
        pill: "gap-0.5 rounded-full bg-well p-1 dark:bg-fill-hover",
        underline:
          "gap-1 shadow-[inset_0_-1px_0_var(--border)] data-[orientation=vertical]:gap-0.5 data-[orientation=vertical]:shadow-[inset_1px_0_0_var(--border)]",
        ghost: "gap-0.5",
      },
      size: { xs: "", sm: "", default: "", lg: "" },
    },
    compoundVariants: [
      { variant: ["default", "pill"], size: "xs", class: "p-0.5" },
    ],
    defaultVariants: { variant: "default", size: "default" },
  },
);

export const tabsTabVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 font-medium whitespace-nowrap text-muted-foreground transition-[color,transform] duration-instant outline-none hover:text-foreground focus-key:focus-border motion-safe:active:scale-[0.97] data-[orientation=vertical]:justify-start data-disabled:pointer-events-none data-disabled:opacity-64 data-icon-only:aspect-square data-icon-only:px-0 [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "rounded-full",
        pill: "rounded-full",
        underline: "rounded-md focus-key:focus-border data-selected:text-foreground",
        ghost: "rounded-full focus-key:focus-border",
      },
      size: {
        xs: "px-2.5 text-ui-xs [&_svg]:size-3",
        sm: "px-3 text-ui-sm",
        default: "px-3.5 text-ui",
        lg: "px-4 text-ui-lg [&_svg]:size-4",
      },
    },
    compoundVariants: [
      { variant: ["default", "pill"], size: "xs", class: "h-6" },
      { variant: ["default", "pill"], size: "sm", class: "h-7" },
      { variant: ["default", "pill"], size: "default", class: "h-8" },
      { variant: ["default", "pill"], size: "lg", class: "h-9" },
      { variant: "underline", size: "xs", class: "h-6 px-1.5" },
      { variant: "underline", size: "sm", class: "h-7 px-2" },
      { variant: "underline", size: "default", class: "h-8 px-2.5" },
      { variant: "underline", size: "lg", class: "h-9 px-3" },
      { variant: "ghost", size: "xs", class: "h-6 px-2" },
      { variant: "ghost", size: "sm", class: "h-7 px-2.5" },
      { variant: "ghost", size: "default", class: "h-8 px-3" },
      { variant: "ghost", size: "lg", class: "h-9 px-3.5" },
    ],
    defaultVariants: { variant: "default", size: "default" },
  },
);

type TabsListVariantProps = VariantProps<typeof tabsListVariants>;
export type TabsSize = NonNullable<TabsListVariantProps["size"]>;
export type TabsVariant = NonNullable<TabsListVariantProps["variant"]>;

const TabsListContext = createContext<{ readonly size: TabsSize; readonly variant: TabsVariant; readonly ready: boolean }>({
  size: "default",
  variant: "default",
  ready: true,
});

/*
 * Until the gliding indicator has measured its tab (it can't before hydration), the selected tab
 * paints the indicator's look itself, so the page never shows tabs with nothing selected.
 */
const SELECTED_FALLBACK: Record<TabsVariant, string> = {
  ghost: "data-selected:bg-fill-active data-selected:text-foreground",
  default: "data-selected:bg-foreground data-selected:text-background",
  pill: "data-selected:bg-foreground data-selected:text-background",
  // A flat bar like the indicator's, not an inset shadow: a shadow follows the tab's rounded corners
  // and curls up at both ends.
  underline:
    "data-selected:after:pointer-events-none data-selected:after:absolute data-selected:after:rounded-full data-selected:after:bg-foreground data-[orientation=horizontal]:data-selected:after:inset-x-0 data-[orientation=horizontal]:data-selected:after:bottom-0 data-[orientation=horizontal]:data-selected:after:h-0.5 data-[orientation=vertical]:data-selected:after:inset-y-0 data-[orientation=vertical]:data-selected:after:start-0 data-[orientation=vertical]:data-selected:after:w-0.5",
};

const INDICATOR: Record<TabsVariant, string> = {
  ghost: "rounded-full bg-fill-active",
  default: "rounded-full bg-foreground",
  pill: "rounded-full bg-foreground",
  underline: "rounded-full bg-foreground",
};

export type TabsProps = KobalteAttrs<Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange">> & {
  value?: string;
  defaultValue?: string;
  /** Called with the newly selected tab's value. */
  onChange?: (value: string) => void;
  orientation?: "horizontal" | "vertical";
  /** `automatic` selects on arrow-key focus; `manual` waits for Enter or Space. Default automatic. */
  activationMode?: "automatic" | "manual";
  disabled?: boolean;
};

/** True once a tab has been chosen: until then the selected panel is the page as served, and doesn't animate in. */
const TabsChangedContext = createContext<() => boolean>(() => true);

export function Tabs(props: TabsProps) {
  const rest = omit(props, "class", "onChange");
  const [changed, setChanged] = createSignal(false, { ownedWrite: true });
  return (
    <TabsChangedContext value={changed}>
      <KTabs
        data-slot="tabs"
        class={cn("flex flex-col gap-3 data-[orientation=vertical]:flex-row", props.class)}
        onChange={(value: string) => {
          setChanged(true);
          props.onChange?.(value);
        }}
        {...rest}
      />
    </TabsChangedContext>
  );
}

export type TabsListProps = KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>> & {
  size?: TabsSize;
  variant?: TabsVariant;
};

/** Tab row. Follows the root orientation. `size` and `variant` apply to every tab inside. */
export function TabsList(props: TabsListProps) {
  const rest = omit(props, "class", "children", "size", "variant");
  const size = () => props.size ?? "default";
  const variant = () => props.variant ?? "default";
  let hoverEl!: HTMLSpanElement;
  const moveHover = createIndicatorMotion();
  const [ready, setReady] = createSignal(false, { ownedWrite: true });

  function onPointerOver(e: PointerEvent) {
    if (e.pointerType !== "mouse" || !hoverEl) return;
    const tab = (e.target as HTMLElement).closest<HTMLElement>('[role="tab"]');
    if (!tab || tab.matches("[data-selected],[data-disabled]")) {
      hoverEl.style.opacity = "0";
      return;
    }
    moveHover(hoverEl, { x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight }, true);
  }
  function onPointerLeave() {
    if (hoverEl) hoverEl.style.opacity = "0";
  }
  /** The pressed tab becomes the selected one: only the chip moves, the hover fill goes at once. */
  function onPointerDown() {
    if (hoverEl) hoverEl.style.opacity = "0";
  }

  return (
    <TabsListContext
      value={{
        get size() {
          return size();
        },
        get variant() {
          return variant();
        },
        get ready() {
          return ready();
        },
      }}
    >
      <KTabs.List
        data-slot="tabs-list"
        data-size={size()}
        data-variant={variant()}
        onPointerOver={onPointerOver}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
        class={cn(tabsListVariants({ size: size(), variant: variant() }), props.class)}
        {...rest}
      >
        {props.children}
        <span
          ref={hoverEl}
          aria-hidden="true"
          data-slot="tabs-hover"
          class={cn(
            "pointer-events-none absolute top-0 left-0 -z-20 opacity-0 transition-opacity duration-instant",
            // Fainter than the chip, so the selected tab always reads as the selected one.
            variant() === "ghost" ? "bg-fill-hover/40" : "bg-fill-hover/80",
            variant() === "underline" ? "rounded-lg" : "rounded-full",
          )}
        />
        <TabsIndicator variant={variant()} onPlaced={() => setReady(true)} />
      </KTabs.List>
    </TabsListContext>
  );
}

/**
 * Glides under the selected tab with a spring (a fade when motion is reduced). Written here rather
 * than with Kobalte's indicator, which only tracks one axis.
 */
function TabsIndicator(props: { variant: TabsVariant; onPlaced: () => void }) {
  const ctx = useTabsContext();
  let el!: HTMLSpanElement;
  const sync = () => {
    if (props.variant !== "underline") {
      syncIndicatorClips(el?.parentElement ?? null, el ?? null);
    }
  };
  const move = createIndicatorMotion(SPRING_TABS, sync);

  /** The box under a tab: the full chip, or a 2px bar along its bottom (start edge when vertical). */
  function target(tab: HTMLElement) {
    const box = { x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight };
    if (props.variant !== "underline") return box;
    return untrack(ctx.orientation) === "vertical"
      ? { x: 0, y: box.y, width: 2, height: box.height }
      : { x: box.x, y: box.y + box.height - 2, width: box.width, height: 2 };
  }

  /**
   * The effect passes the tab it tracked; layout callbacks read the current one untracked. When the
   * tabs are rebuilt (a list whose items change), that element can be a detached old one measuring
   * 0×0, which hid the bar: fall back to the selected tab in the list.
   */
  function place(animated: boolean, tab = untrack(ctx.selectedTab)) {
    if (!el) return;
    if (!tab?.isConnected) tab = el.parentElement?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ?? undefined;
    move(el, tab ? target(tab) : null, animated);
    if (tab && tab.offsetWidth > 0 && tab.offsetHeight > 0) props.onPlaced();
  }

  onSettled(() => {
    place(false);
    // Layout shifts (fonts, container width) snap; only selection changes glide.
    const ro = new ResizeObserver(() => place(false));
    const list = el.parentElement;
    const observeTabs = () => list?.querySelectorAll('[role="tab"]').forEach((t) => ro.observe(t));
    // Tabs added or rebuilt later need observing too, and the bar re-placing under the new element.
    const mo = new MutationObserver(() => {
      observeTabs();
      place(false);
    });
    if (list) {
      ro.observe(list);
      observeTabs();
      mo.observe(list, { childList: true });
    }
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  });

  createEffect(
    () => ctx.selectedTab(),
    (tab) => {
      place(true, tab);
    },
  );

  return (
    <span
      ref={el}
      aria-hidden="true"
      data-slot="tabs-indicator"
      class={cn(
        "pointer-events-none absolute top-0 left-0 -z-10 opacity-0",
        INDICATOR[props.variant],
      )}
    />
  );
}

export type TabsTabProps = KobalteAttrs<Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "type">> & {
  value: string;
  disabled?: boolean;
  /** Square tab holding a single icon. Give it an `aria-label`: it names the tab and shows as its tooltip. */
  iconOnly?: boolean;
};

export function TabsTab(props: TabsTabProps) {
  const list = useContext(TabsListContext);
  const rest = omit(props, "class", "iconOnly", "children");
  let trigger!: HTMLButtonElement;
  let mask!: HTMLSpanElement;
  // The label's ink follows the gliding chip pixel for pixel: a copy of it, clipped to the chip.
  const masked = () => list.variant !== "underline";

  onSettled(() => {
    if (!masked() || !trigger || !mask) return;
    const mirror = () => {
      mask.replaceChildren(
        ...Array.from(trigger.childNodes)
          .filter((n) => n !== mask)
          .map((n) => n.cloneNode(true)),
      );
      const indicator = trigger.parentElement?.querySelector<HTMLElement>('[data-slot="tabs-indicator"]') ?? null;
      syncIndicatorClips(trigger.parentElement, indicator);
    };
    mirror();
  });

  // An icon-only tab names itself in a tooltip as well as to screen readers.
  const hint = () => (props.iconOnly ? (props["aria-label"] as string | undefined) : undefined);
  return (
    <Tooltip disabled={!hint()}>
    <TooltipTrigger
      as={KTabs.Trigger}
      ref={trigger}
      data-slot="tabs-tab"
      data-size={list.size}
      data-icon-only={props.iconOnly ? "" : undefined}
      class={cn(tabsTabVariants({ size: list.size, variant: list.variant }), !list.ready && SELECTED_FALLBACK[list.variant], props.class)}
      {...rest}
    >
      {props.children}
      <Show when={masked()}>
        <span
          ref={mask}
          data-indicator-mask=""
          aria-hidden="true"
          inert
          class={cn(
            "pointer-events-none absolute inset-0 inline-flex items-center justify-center [&_svg]:size-3.5 [&_svg]:shrink-0",
            list.variant === "ghost" ? "text-foreground" : "text-background",
          )}
          style={{ gap: "inherit", padding: "inherit", "clip-path": "inset(0 100% 0 0)" }}
        />
      </Show>
    </TooltipTrigger>
    <TooltipContent>{hint()}</TooltipContent>
    </Tooltip>
  );
}

export type TabsPanelProps = KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>> & {
  value: string;
  /** Keep the panel mounted while hidden. */
  forceMount?: boolean;
  /** Turns prose styles back on for this panel inside a `typeset` container (or names a preset). */
  typeset?: boolean | "docs" | "reading" | "chat";
};

export function TabsPanel(props: TabsPanelProps) {
  const rest = omit(props, "class", "typeset");
  const changed = useContext(TabsChangedContext);
  return (
    <KTabs.Content
      data-slot="tabs-panel"
      data-typeset={props.typeset === true ? "" : props.typeset || undefined}
      class={cn(
        "outline-none focus-key:focus-border",
        // Only a panel the reader switched to slides in; the one the page loads with is already there.
        changed() &&
          "data-selected:animate-in data-selected:fade-in-0 data-selected:slide-in-from-bottom-1 data-selected:duration-quick data-selected:ease-ash motion-reduce:animate-none",
        props.class,
      )}
      {...rest}
    />
  );
}
