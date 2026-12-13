import { DropdownMenu as KMenu } from "@kobalte/core/dropdown-menu";
import type { JSX } from "@solidjs/web";
import { omit, onSettled } from "solid-js";
import { animate } from "motion";
import { CheckIcon } from "../icons";
import { cn, type KobalteAttrs } from "./utils";
import { SPRING_THUMB, popupMotion, reducedMotion } from "./motion";

/*
 * Styled Kobalte dropdown-menu parts shared by the navigation components (breadcrumb overflow,
 * user menu, workspace / version / locale switchers).
 * shortcut: a private copy of the menu styles, replace with the shared Menu component once it lands.
 */

export const NavMenu = KMenu;
export const NavMenuTrigger = KMenu.Trigger;
export const NavMenuGroup = KMenu.Group;
export const NavMenuRadioGroup = KMenu.RadioGroup;

export const navMenuContentClass =
  "relative isolate z-50 max-h-(--kb-popper-content-available-height) min-w-44 origin-(--kb-menu-content-transform-origin) overflow-y-auto overscroll-contain frame-lg frame-p-1 bg-popover text-popover-foreground shadow-surface outline-none " + popupMotion;

export const navMenuItemClass =
  "relative flex min-h-6.5 w-full cursor-default items-center gap-2 rounded-inner px-2 py-px text-ui text-foreground no-underline outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-64 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground data-highlighted:[&_svg]:text-foreground";

/**
 * Makes one highlight glide between a menu's items with a spring instead of jumping row to row.
 * Call from `onSettled` with the menu content and an absolutely positioned highlight inside it.
 */
export function glideHighlight(content: HTMLElement, glide: HTMLElement) {
  let shown = false;
  const follow = () => {
    const item = Array.from(content.querySelectorAll<HTMLElement>("[data-highlighted]")).find((el) => el.closest("[role=menu]") === content);
    if (!item) {
      glide.style.opacity = "0";
      shown = false;
      return;
    }
    const to = { y: item.offsetTop, height: item.offsetHeight };
    glide.style.left = `${item.offsetLeft}px`;
    glide.style.width = `${item.offsetWidth}px`;
    if (!shown || reducedMotion()) {
      glide.style.transform = `translateY(${to.y}px)`;
      glide.style.height = `${to.height}px`;
      glide.style.opacity = "1";
    } else {
      void animate(glide, { y: to.y, height: `${to.height}px` }, SPRING_THUMB);
    }
    shown = true;
  };
  const mo = new MutationObserver(follow);
  mo.observe(content, { subtree: true, attributes: true, attributeFilter: ["data-highlighted"] });
  follow();
  return () => mo.disconnect();
}

/** The gliding highlight: render it as the first child of a menu's content. */
export function MenuHighlight() {
  let glide!: HTMLSpanElement;
  onSettled(() => (glide.parentElement ? glideHighlight(glide.parentElement, glide) : undefined));
  return <span ref={glide} aria-hidden="true" data-slot="menu-highlight" class="pointer-events-none absolute top-0 -z-10 rounded-inner bg-secondary opacity-0" />;
}

export function NavMenuContent(props: KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>>) {
  const rest = omit(props, "class", "children");
  return (
    <KMenu.Portal>
      <KMenu.Content data-slot="menu-content" class={cn(navMenuContentClass, props.class)} {...rest}>
        <MenuHighlight />
        {props.children}
      </KMenu.Content>
    </KMenu.Portal>
  );
}

export type NavMenuItemProps = KobalteAttrs<Omit<JSX.HTMLAttributes<HTMLDivElement>, "onSelect">> & {
  onSelect?: () => void;
  disabled?: boolean;
  /** Keep the menu open after selecting. */
  closeOnSelect?: boolean;
  /** Render the item as a link. */
  href?: string;
  hreflang?: string;
  variant?: "default" | "destructive";
  textValue?: string;
};

export function NavMenuItem(props: NavMenuItemProps) {
  const rest = omit(props, "class", "href", "variant");
  return (
    <KMenu.Item
      as={props.href ? "a" : "div"}
      href={props.href}
      data-slot="menu-item"
      data-variant={props.variant ?? "default"}
      class={cn(
        navMenuItemClass,
        "data-[variant=destructive]:text-destructive-text data-[variant=destructive]:[&_svg]:text-destructive-text/80",
        props.class,
      )}
      {...rest}
    />
  );
}

export type NavMenuRadioItemProps = KobalteAttrs<Omit<JSX.HTMLAttributes<HTMLDivElement>, "onSelect">> & {
  onSelect?: () => void;
  value: string;
  disabled?: boolean;
  closeOnSelect?: boolean;
  textValue?: string;
};

/** A choice in a `NavMenuRadioGroup`; the chosen one shows a check at the end (neutral, never accent-tinted). */
export function NavMenuRadioItem(props: NavMenuRadioItemProps) {
  const rest = omit(props, "class", "children");
  return (
    <KMenu.RadioItem data-slot="menu-radio-item" class={cn(navMenuItemClass, "pe-7", props.class)} {...rest}>
      {props.children}
      <KMenu.ItemIndicator class="absolute end-2 flex size-4 items-center justify-center">
        <CheckIcon class="text-foreground!" />
      </KMenu.ItemIndicator>
    </KMenu.RadioItem>
  );
}

export function NavMenuLabel(props: JSX.HTMLAttributes<HTMLDivElement>) {
  const rest = omit(props, "class");
  return <div data-slot="menu-label" role="presentation" class={cn("px-2 pt-1.5 pb-1 text-ui-sm text-muted-foreground", props.class)} {...rest} />;
}

export function NavMenuSeparator(props: { class?: string }) {
  return <KMenu.Separator data-slot="menu-separator" class={cn("mx-2 my-1 h-px border-0 bg-border", props.class)} />;
}
