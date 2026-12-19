import type { JSX, ValidComponent } from "@solidjs/web";
import { dynamic, isServer } from "@solidjs/web";
import { createContext, createEffect, createMemo, createSignal, For, Show, omit, onSettled, useContext } from "solid-js";
import { cva } from "class-variance-authority";
import { ChevronRightIcon, MoreHorizontalIcon } from "../icons";
import { cn } from "../lib/utils";
import { NavMenu, NavMenuContent, NavMenuItem, NavMenuTrigger } from "../lib/nav-menu";
import { useLabels } from "./locale-provider";
import { WithTooltip } from "./tooltip";

/*
 * The trail from the top of a hierarchy to the page you are on. Compose the parts yourself, or
 * pass `items` to `BreadcrumbTrail`, which folds the middle into a "…" menu past `maxItems`, and
 * with `fit` also whenever the row gets too narrow. Long labels in a trail shorten with an
 * ellipsis and show in full on hover.
 */

export type BreadcrumbSize = "sm" | "default" | "lg";

const BreadcrumbSizeContext = createContext<() => BreadcrumbSize>(() => "default");

export function Breadcrumb(props: JSX.HTMLAttributes<HTMLElement>) {
  const labels = useLabels("breadcrumb");
  const rest = omit(props, "aria-label");
  return <nav data-slot="breadcrumb" aria-label={props["aria-label"] ?? labels().breadcrumb} {...rest} />;
}

// Crumb heights step with Button: sm 24px, default 28px (the toolbar size), lg 32px.
export const breadcrumbCrumbVariants = cva(
  "inline-flex min-w-0 items-center gap-1.5 transition-[background-color,color,box-shadow] duration-instant outline-none [&_svg]:shrink-0",
  {
    variants: {
      size: {
        sm: "h-6 rounded-sm px-1.5 text-ui-sm [&_svg]:size-3",
        default: "h-7 rounded-md px-2 [&_svg]:size-3.5",
        lg: "h-8 rounded-lg px-2.5 text-ui-lg [&_svg]:size-4",
      },
    },
    defaultVariants: { size: "default" },
  },
);

/** `size` applies to every crumb, separator and ellipsis inside. */
export function BreadcrumbList(props: JSX.HTMLAttributes<HTMLOListElement> & { size?: BreadcrumbSize }) {
  const rest = omit(props, "class", "size");
  const size = () => props.size ?? "default";
  return (
    <BreadcrumbSizeContext value={size}>
      <ol
        data-slot="breadcrumb-list"
        data-size={size()}
        class={cn(
          "flex flex-wrap items-center gap-0.5 break-words text-muted-foreground",
          size() === "sm" ? "text-ui-sm" : size() === "lg" ? "text-ui-lg" : "text-ui",
          props.class,
        )}
        {...rest}
      />
    </BreadcrumbSizeContext>
  );
}

/**
 * Each crumb fades and slides in softly when it mounts (e.g. navigating deeper). Crumbs in the
 * served HTML are already there: @starting-style would fade them in on every page load.
 */
export function BreadcrumbItem(props: JSX.LiHTMLAttributes<HTMLLIElement>) {
  const rest = omit(props, "class");
  return (
    <li
      data-slot="breadcrumb-item"
      class={cn(
        "inline-flex min-w-0 items-center gap-0.5",
        !isServer &&
          "transition-[opacity,translate] duration-calm ease-ash starting:-translate-x-1 starting:opacity-0 motion-reduce:transition-none",
        props.class,
      )}
      {...rest}
    />
  );
}

export type BreadcrumbLinkProps = JSX.AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** Element or component to render, e.g. a router Link. Default `a`. */
  as?: ValidComponent;
};

/** Link crumb. Renders an `<a>`; pass `as` for a router link. */
export function BreadcrumbLink(props: BreadcrumbLinkProps) {
  const size = useContext(BreadcrumbSizeContext);
  const rest = omit(props, "class", "as");
  const Tag = dynamic(() => props.as ?? "a");
  return (
    <Tag
      data-slot="breadcrumb-link"
      class={cn(
        breadcrumbCrumbVariants({ size: size() }),
        "cursor-pointer hover:bg-muted hover:text-foreground focus-key:focus-border",
        props.class,
      )}
      {...rest}
    />
  );
}

/** The current page: plain foreground text (no chip), marked `aria-current`. */
export function BreadcrumbPage(props: JSX.HTMLAttributes<HTMLSpanElement>) {
  const size = useContext(BreadcrumbSizeContext);
  const rest = omit(props, "class");
  return (
    <span
      data-slot="breadcrumb-page"
      aria-current="page"
      class={cn(breadcrumbCrumbVariants({ size: size() }), "font-medium text-foreground", props.class)}
      {...rest}
    />
  );
}

export function BreadcrumbSeparator(props: JSX.LiHTMLAttributes<HTMLLIElement>) {
  const size = useContext(BreadcrumbSizeContext);
  const rest = omit(props, "class", "children");
  return (
    <li
      data-slot="breadcrumb-separator"
      role="presentation"
      aria-hidden="true"
      class={cn(
        "flex items-center text-muted-foreground/60",
        size() === "sm" ? "[&>svg]:size-3" : size() === "lg" ? "[&>svg]:size-4" : "[&>svg]:size-3.5",
        props.class,
      )}
      {...rest}
    >
      {props.children ?? <ChevronRightIcon class="rtl:rotate-180" />}
    </li>
  );
}

export type BreadcrumbHiddenItem = {
  label: JSX.Element;
  href?: string;
  icon?: JSX.Element;
  onClick?: () => void;
};

export type BreadcrumbEllipsisProps = Omit<JSX.HTMLAttributes<HTMLSpanElement>, "children"> & {
  /** The hidden crumbs. With items the "…" is a button that opens them as a menu; without, a plain marker. */
  items?: BreadcrumbHiddenItem[];
  /** Accessible name of the menu button. Default from the locale. */
  label?: string;
};

export function BreadcrumbEllipsis(props: BreadcrumbEllipsisProps) {
  const labels = useLabels("breadcrumb");
  const size = useContext(BreadcrumbSizeContext);
  const rest = omit(props, "class", "items", "label");
  const box = () =>
    cn(
      "inline-flex items-center justify-center",
      size() === "sm" ? "size-6 rounded-sm [&_svg]:size-3.5" : size() === "lg" ? "size-8 rounded-lg [&_svg]:size-4" : "size-7 rounded-md [&_svg]:size-4",
      props.class,
    );
  return (
    <Show
      when={props.items?.length}
      fallback={
        <span data-slot="breadcrumb-ellipsis" role="presentation" aria-hidden="true" class={box()} {...rest}>
          <MoreHorizontalIcon />
        </span>
      }
    >
      <NavMenu placement="bottom-start" gutter={4}>
        <NavMenuTrigger
          as={WithTooltip}
          tip={props.label ?? labels().showHiddenBreadcrumbs}
          data-slot="breadcrumb-ellipsis"
          aria-label={props.label ?? labels().showHiddenBreadcrumbs}
          class={cn(
            box(),
            "cursor-pointer transition-[background-color,color,box-shadow] duration-instant outline-none hover:bg-muted hover:text-foreground focus-key:focus-border data-expanded:bg-secondary data-expanded:text-foreground",
          )}
        >
          <MoreHorizontalIcon />
        </NavMenuTrigger>
        <NavMenuContent>
          <For each={props.items}>
            {(item) => (
              <NavMenuItem href={item.href} onSelect={item.onClick}>
                {item.icon}
                {item.label}
              </NavMenuItem>
            )}
          </For>
        </NavMenuContent>
      </NavMenu>
    </Show>
  );
}

export type BreadcrumbTrailItem = BreadcrumbHiddenItem & {
  /** Plain-text name, shown as the hover title when a long label is cut short. */
  title?: string;
};

export type BreadcrumbTrailProps = Omit<JSX.HTMLAttributes<HTMLElement>, "children"> & {
  /** From the top down; the last one is the current page. */
  items: BreadcrumbTrailItem[];
  size?: BreadcrumbSize;
  /** Most crumbs shown before the middle folds into "…". Default 4. */
  maxItems?: number;
  itemsBeforeCollapse?: number;
  itemsAfterCollapse?: number;
  /** Between crumbs: a chevron (default), a slash, or your own element. */
  separator?: "chevron" | "slash" | JSX.Element;
  /** Also fold crumbs, one at a time, while the row is too narrow for them. Default false. */
  fit?: boolean;
};

// A crumb label may take at most this much before it shortens with an ellipsis.
const LABEL_CAP = 200;

/** Convenience trail: renders `items` and folds the middle into an ellipsis menu. */
export function BreadcrumbTrail(props: BreadcrumbTrailProps) {
  const rest = omit(props, "items", "size", "maxItems", "itemsBeforeCollapse", "itemsAfterCollapse", "separator", "fit");
  const items = createMemo(() => props.items);
  // Extra crumbs folded because the row is too narrow (only with `fit`).
  const [extra, setExtra] = createSignal(0);
  let list: HTMLOListElement | undefined;

  const layout = createMemo(() => {
    const all = items();
    const n = all.length;
    const before = props.itemsBeforeCollapse ?? 1;
    const after = props.itemsAfterCollapse ?? 2;
    const byCount = n > (props.maxItems ?? 4) && before + after < n ? n - before - after : 0;
    const hidden = Math.min(Math.max(0, n - before - 1), byCount + extra());
    const tailFrom = before + hidden;
    return {
      head: all.slice(0, hidden ? before : n),
      hidden: hidden ? all.slice(before, tailFrom) : [],
      tail: hidden ? all.slice(tailFrom) : [],
      tailStart: tailFrom,
      canFoldMore: hidden < n - before - 1,
    };
  });

  createEffect(
    () => [items().length, props.maxItems] as const,
    () => {
      setExtra(0);
    },
  );

  /** Width the crumbs want: each label at full size, capped at LABEL_CAP. */
  function need(ol: HTMLElement) {
    let sum = 0;
    for (const li of Array.from(ol.children) as HTMLElement[]) {
      const label = li.querySelector<HTMLElement>("[data-label]");
      const box = li.getBoundingClientRect().width;
      sum += label ? box - label.getBoundingClientRect().width + Math.min(label.scrollWidth, LABEL_CAP) : box;
    }
    return sum + Math.max(0, ol.children.length - 1) * 2;
  }

  function check() {
    if (!props.fit || !list) return;
    if (layout().canFoldMore && need(list) > list.clientWidth + 1) setExtra((e) => e + 1);
  }

  onSettled(() => {
    if (!list) return;
    let width = list.clientWidth;
    check();
    const ro = new ResizeObserver(() => {
      if (Math.abs(list!.clientWidth - width) < 1) return;
      width = list!.clientWidth;
      setExtra(0);
      requestAnimationFrame(check);
    });
    ro.observe(list);
    return () => ro.disconnect();
  });

  createEffect(layout, () => {
    requestAnimationFrame(check);
  });

  const separator = () => {
    const s = props.separator;
    if (s === "slash") return <span class="px-0.5">/</span>;
    if (s === "chevron" || s === undefined) return undefined;
    return s;
  };

  // `current` is an accessor: the trail recomputes its layout whenever `items` changes, and a
  // plain boolean read here would rebuild every crumb (replaying its enter transition) each time.
  const crumb = (item: BreadcrumbTrailItem, current: () => boolean) => {
    const label = (
      <>
        {item.icon}
        <span data-label="" class="truncate" style={{ "max-width": `${LABEL_CAP}px` }}>
          {item.label}
        </span>
      </>
    );
    const title = (e: PointerEvent) => {
      const el = e.currentTarget as HTMLElement;
      const text = el.querySelector<HTMLElement>("[data-label]");
      if (text && text.scrollWidth > text.clientWidth + 1) el.title = item.title ?? text.textContent ?? "";
      else el.removeAttribute("title");
    };
    return (
      <BreadcrumbItem>
        {current() ? (
          <BreadcrumbPage onPointerEnter={title}>{label}</BreadcrumbPage>
        ) : item.href ? (
          <BreadcrumbLink href={item.href} onClick={item.onClick} onPointerEnter={title}>
            {label}
          </BreadcrumbLink>
        ) : item.onClick ? (
          <BreadcrumbLink as="button" type="button" onClick={item.onClick} onPointerEnter={title}>
            {label}
          </BreadcrumbLink>
        ) : (
          <span
            data-slot="breadcrumb-text"
            class={breadcrumbCrumbVariants({ size: props.size ?? "default" })}
            onPointerEnter={title}
          >
            {label}
          </span>
        )}
      </BreadcrumbItem>
    );
  };

  return (
    <Breadcrumb {...rest}>
      <BreadcrumbList ref={list} size={props.size} class="flex-nowrap">
        <For each={layout().head}>
          {(item, i) => (
            <>
              <Show when={i() > 0}>
                <BreadcrumbSeparator>{separator()}</BreadcrumbSeparator>
              </Show>
              {crumb(item, () => !layout().hidden.length && i() === items().length - 1)}
            </>
          )}
        </For>
        <Show when={layout().hidden.length}>
          <BreadcrumbSeparator>{separator()}</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbEllipsis items={layout().hidden} />
          </BreadcrumbItem>
          <For each={layout().tail}>
            {(item, i) => (
              <>
                <BreadcrumbSeparator>{separator()}</BreadcrumbSeparator>
                {crumb(item, () => layout().tailStart + i() === items().length - 1)}
              </>
            )}
          </For>
        </Show>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
