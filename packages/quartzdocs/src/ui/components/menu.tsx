import { DropdownMenu as KMenu } from "@kobalte/core/dropdown-menu";
import type { JSX } from "@solidjs/web";
import { For, Show, createContext, omit, useContext } from "solid-js";
import { CheckIcon, ChevronRightIcon } from "../icons";
import { PopupGlide } from "../lib/glide";
import { createOverlayState } from "../lib/presence";
import { HoverOpenContext, createHoverOpen, useHoverPopup, withHoverTrigger, type HoverOpenProps } from "../lib/hover-open";
import { popupMotion } from "../lib/motion";
import { cn, type KobalteAttrs } from "../lib/utils";

type Side = "top" | "bottom" | "left" | "right";
type Align = "start" | "center" | "end";

export type MenuProps = {
  children: JSX.Element;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Where it opens; flips when the other side has more room. Default "bottom". */
  side?: Side;
  /** Which edges of menu and trigger line up. Default "start". */
  align?: Align;
  /** Gap between trigger and menu in px. Default 6. */
  sideOffset?: number;
  alignOffset?: number;
  /** Block the page while open. Default true, or false with `openOnHover` (the pointer must reach the trigger to leave). */
  modal?: boolean;
} & HoverOpenProps;

function placementOf(side: Side = "bottom", align: Align = "start") {
  return (align === "center" ? side : `${side}-${align}`) as "bottom";
}

/** A menu of actions or choices behind a trigger. */
export function Menu(props: MenuProps) {
  const state = createOverlayState(props);
  const hover = createHoverOpen(props, state.open, state.setOpen);
  return (
    <HoverOpenContext value={hover}>
      <KMenu
        open={state.open()}
        onOpenChange={hover.setOpen}
        forceMount={state.forceMount()}
        placement={placementOf(props.side, props.align)}
        gutter={props.sideOffset ?? 6}
        shift={props.alignOffset ?? 0}
        overflowPadding={8}
        modal={props.modal ?? !props.openOnHover}
      >
        {props.children}
      </KMenu>
    </HoverOpenContext>
  );
}

export const MenuTrigger = withHoverTrigger(KMenu.Trigger);

/** Shared by Menu and ContextMenu popups. */
const menuSurface =
  "relative isolate z-50 max-h-(--kb-popper-content-available-height) min-w-52 origin-(--kb-menu-content-transform-origin) overflow-y-auto overscroll-contain frame-overlay frame-p-1.5 border border-border surface-overlay shadow-surface outline-none";
export const menuPopupClass = menuSurface + " " + popupMotion;

const itemClass =
  "relative flex min-h-8 cursor-default items-center gap-2.5 rounded-inner px-2.5 py-1 text-ui outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-64 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground data-highlighted:[&_svg]:text-foreground";

/** The motion every menu panel shares: it grows out of its trigger and one highlight glides between rows. */
export function MenuGlide() {
  return <PopupGlide highlight />;
}

export type MenuContentProps = KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>> & {
  /** Runs as focus returns to the trigger on close; `preventDefault()` keeps focus where an action put it. */
  onCloseAutoFocus?: (event: Event) => void;
};

export function MenuContent(props: MenuContentProps) {
  const rest = omit(props, "class", "children", "onPointerEnter", "onPointerLeave", "onCloseAutoFocus", "onFocusOut");
  const hover = useHoverPopup(props);
  return (
    <KMenu.Portal>
      <KMenu.Content
        data-slot="menu-content"
        class={cn(menuSurface, "data-closed:pointer-events-none", props.class)}
        onPointerEnter={hover.onPointerEnter}
        onPointerLeave={hover.onPointerLeave}
        onCloseAutoFocus={hover.onCloseAutoFocus}
        onFocusOut={hover.onFocusOut}
        {...rest}
      >
        <MenuGlide />
        {props.children}
      </KMenu.Content>
    </KMenu.Portal>
  );
}

type ItemExtras = {
  /** Called when the item is picked by pointer or keyboard. */
  onSelect?: () => void;
  disabled?: boolean;
  /** Keep the menu open after the pick. */
  closeOnSelect?: boolean;
  /** Text used for type-ahead when the label is not plain text. */
  textValue?: string;
};

export type MenuItemProps = KobalteAttrs<Omit<JSX.HTMLAttributes<HTMLDivElement>, "onSelect">> &
  ItemExtras & {
    variant?: "default" | "destructive";
    /** Indent to line up with checkbox and radio items. */
    inset?: boolean;
  };

export function MenuItem(props: MenuItemProps) {
  const rest = omit(props, "class", "variant", "inset");
  return (
    <KMenu.Item
      data-slot="menu-item"
      data-variant={props.variant ?? "default"}
      class={cn(
        itemClass,
        props.inset && "ps-9",
        "data-[variant=destructive]:text-destructive-text data-[variant=destructive]:[&_svg]:text-destructive-text/80",
        props.class,
      )}
      {...rest}
    />
  );
}

/** A menu row that is a real link: it navigates with the browser, and modified clicks open a tab. */
export function MenuLinkItem(props: KobalteAttrs<JSX.AnchorHTMLAttributes<HTMLAnchorElement>> & ItemExtras & { inset?: boolean }) {
  const rest = omit(props, "class", "inset");
  return <KMenu.Item as="a" data-slot="menu-link-item" class={cn(itemClass, props.inset && "ps-9", props.class)} {...(rest as any)} />;
}

export type MenuCheckboxItemProps = KobalteAttrs<Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange" | "onSelect">> &
  ItemExtras & {
    checked?: boolean;
    defaultChecked?: boolean;
    onChange?: (checked: boolean) => void;
  };

export function MenuCheckboxItem(props: MenuCheckboxItemProps) {
  const rest = omit(props, "class", "children");
  return (
    <KMenu.CheckboxItem data-slot="menu-checkbox-item" class={cn(itemClass, props.class)} closeOnSelect={false} {...rest}>
      {props.children}
      <MenuCheck />
    </KMenu.CheckboxItem>
  );
}

/* Checkbox and radio items show their state at the end of the row, where it doesn't push every
   label in the menu sideways; both use a check, as a menu choice reads the same either way. The
   check stays mounted and pops in and out from 0.6 scale, so a radio pick moves visibly. */
function MenuCheck() {
  return (
    <KMenu.ItemIndicator
      forceMount
      class="ms-auto flex size-4 shrink-0 scale-60 items-center justify-center ps-0 opacity-0 transition-[opacity,scale] duration-quick ease-ash data-checked:scale-100 data-checked:opacity-100 motion-reduce:scale-100"
    >
      <CheckIcon class="text-foreground!" />
    </KMenu.ItemIndicator>
  );
}

const MenuInGroupContext = createContext(false);

export type MenuRadioGroupProps = {
  children: JSX.Element;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
};

export function MenuRadioGroup(props: MenuRadioGroupProps) {
  return (
    <MenuInGroupContext value={true}>
      <KMenu.RadioGroup value={props.value} defaultValue={props.defaultValue} onChange={props.onChange} disabled={props.disabled}>
        {props.children}
      </KMenu.RadioGroup>
    </MenuInGroupContext>
  );
}

export function MenuRadioItem(props: KobalteAttrs<Omit<JSX.HTMLAttributes<HTMLDivElement>, "onSelect">> & ItemExtras & { value: string }) {
  const rest = omit(props, "class", "children");
  return (
    <KMenu.RadioItem data-slot="menu-radio-item" class={cn(itemClass, props.class)} closeOnSelect={false} {...rest}>
      {props.children}
      <MenuCheck />
    </KMenu.RadioItem>
  );
}

export function MenuGroup(props: { children: JSX.Element; class?: string }) {
  return (
    <MenuInGroupContext value={true}>
      <KMenu.Group class={props.class}>{props.children}</KMenu.Group>
    </MenuInGroupContext>
  );
}

/** A small heading. Inside a group it names the group; outside it is a plain heading. */
export function MenuLabel(props: KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>> & { inset?: boolean }) {
  const inGroup = useContext(MenuInGroupContext);
  const rest = omit(props, "class", "inset");
  const cls = () => cn("px-2.5 pt-2 pb-1 text-ui-sm text-muted-foreground", props.inset && "ps-9", props.class);
  return (
    <Show when={inGroup} fallback={<div data-slot="menu-label" role="presentation" class={cls()} {...(rest as JSX.HTMLAttributes<HTMLDivElement>)} />}>
      <KMenu.GroupLabel as="div" data-slot="menu-label" class={cls()} {...(rest as any)} />
    </Show>
  );
}

/** Inset to the labels, so groups read as one surface rather than stacked panels. */
export function MenuSeparator(props: { class?: string }) {
  return <KMenu.Separator data-slot="menu-separator" class={cn("mx-2.5 my-1.5 h-px border-0 bg-border", props.class)} />;
}

export function MenuShortcut(props: JSX.HTMLAttributes<HTMLSpanElement>) {
  const rest = omit(props, "class");
  // Key glyphs keep their order in right-to-left text.
  return <span data-slot="menu-shortcut" dir="ltr" class={cn("ms-auto ps-4 font-sans text-ui-xs tracking-wide text-muted-foreground/72", props.class)} {...rest} />;
}

export const MenuSub = (props: { children: JSX.Element; open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void }) => (
  <KMenu.Sub overlap gutter={4} shift={-4} open={props.open} defaultOpen={props.defaultOpen} onOpenChange={props.onOpenChange}>
    {props.children}
  </KMenu.Sub>
);

export function MenuSubTrigger(props: KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>> & { disabled?: boolean; textValue?: string }) {
  const rest = omit(props, "class", "children");
  return (
    <KMenu.SubTrigger data-slot="menu-sub-trigger" class={cn(itemClass, "data-expanded:bg-secondary", props.class)} {...rest}>
      {props.children}
      <ChevronRightIcon class="ms-auto rtl:rotate-180" />
    </KMenu.SubTrigger>
  );
}

export function MenuSubContent(props: KobalteAttrs<JSX.HTMLAttributes<HTMLDivElement>>) {
  const rest = omit(props, "class", "children", "onPointerEnter", "onPointerLeave");
  const hover = useHoverPopup(props);
  return (
    <KMenu.Portal>
      <KMenu.SubContent data-slot="menu-sub-content" class={cn(menuPopupClass, props.class)} onPointerEnter={hover.onPointerEnter} onPointerLeave={hover.onPointerLeave} {...rest}>
        <MenuGlide />
        {props.children}
      </KMenu.SubContent>
    </KMenu.Portal>
  );
}

/** One entry of a data-driven menu. */
export type MenuItemData = {
  label: string;
  description?: string;
  icon?: JSX.Element;
  shortcut?: string;
  /** Red label and a red-tinted highlight, for Delete and the like. */
  danger?: boolean;
  /** A hairline above the item, to start a group. */
  divider?: boolean;
  disabled?: boolean;
  /** Makes the item a checkbox choice. */
  checked?: boolean;
  /** Keep the menu open after the pick. */
  keepOpen?: boolean;
  submenu?: MenuItemData[];
  onSelect?: () => void;
};

/** Renders an array of items: the quick way to fill a Menu or ContextMenu. */
export function MenuItems(props: { items: MenuItemData[] }) {
  return (
    <For each={props.items}>
      {(item) => (
        <>
          <Show when={item.divider}>
            <MenuSeparator />
          </Show>
          <Show
            when={item.submenu}
            fallback={
              <Show
                when={item.checked !== undefined}
                fallback={
                  <MenuItem
                    variant={item.danger ? "destructive" : "default"}
                    disabled={item.disabled}
                    closeOnSelect={!item.keepOpen}
                    textValue={item.label}
                    onSelect={item.onSelect}
                  >
                    {item.icon}
                    <MenuItemText label={item.label} description={item.description} />
                    <Show when={item.shortcut}>
                      <MenuShortcut>{item.shortcut}</MenuShortcut>
                    </Show>
                  </MenuItem>
                }
              >
                <MenuCheckboxItem
                  checked={item.checked}
                  disabled={item.disabled}
                  closeOnSelect={!item.keepOpen}
                  textValue={item.label}
                  onChange={() => item.onSelect?.()}
                >
                  <MenuItemText label={item.label} description={item.description} />
                  <Show when={item.shortcut}>
                    <MenuShortcut>{item.shortcut}</MenuShortcut>
                  </Show>
                </MenuCheckboxItem>
              </Show>
            }
          >
            {(sub) => (
              <MenuSub>
                <MenuSubTrigger disabled={item.disabled} textValue={item.label}>
                  {item.icon}
                  {item.label}
                </MenuSubTrigger>
                <MenuSubContent>
                  <MenuItems items={sub()} />
                </MenuSubContent>
              </MenuSub>
            )}
          </Show>
        </>
      )}
    </For>
  );
}

function MenuItemText(props: { label: string; description?: string }) {
  return (
    <Show when={props.description} fallback={<span class="min-w-0 truncate">{props.label}</span>}>
      <span class="flex min-w-0 flex-col py-1">
        <span class="truncate">{props.label}</span>
        <span class="truncate text-ui-sm text-muted-foreground">{props.description}</span>
      </span>
    </Show>
  );
}

/*
 * The same parts under the names shadcn/ui and Radix use, so `DropdownMenu` is found by anyone
 * looking for it. They are the Menu parts, not a second implementation.
 */
export {
  Menu as DropdownMenu,
  MenuTrigger as DropdownMenuTrigger,
  MenuContent as DropdownMenuContent,
  MenuItem as DropdownMenuItem,
  MenuLinkItem as DropdownMenuLinkItem,
  MenuCheckboxItem as DropdownMenuCheckboxItem,
  MenuRadioGroup as DropdownMenuRadioGroup,
  MenuRadioItem as DropdownMenuRadioItem,
  MenuGroup as DropdownMenuGroup,
  MenuLabel as DropdownMenuLabel,
  MenuSeparator as DropdownMenuSeparator,
  MenuShortcut as DropdownMenuShortcut,
  MenuSub as DropdownMenuSub,
  MenuSubTrigger as DropdownMenuSubTrigger,
  MenuSubContent as DropdownMenuSubContent,
};
