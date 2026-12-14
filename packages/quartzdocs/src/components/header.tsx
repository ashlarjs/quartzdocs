// Site header: mark and title, section links, search, GitHub, theme, and an optional
// primary link. A site's `header` module can add to it (HeaderSlots). Ported from AshlarUI's docs site (components/astro/Header.astro).

import { useLocation } from "@solidjs/router";
import { For, onSettled, Show } from "solid-js";
import { config } from "../site.ts";
import { GithubIcon } from "../ui/icons/index.tsx";
import { Mark } from "./icons.tsx";
import { MobileNav } from "./mobile-nav.tsx";
import { Search } from "./search.tsx";
import { HeaderActions, HeaderEnd, HeaderNav } from "virtual:quartzdocs/header";
import { ThemeMenu } from "./theme-menu.tsx";
import { iconLink } from "./theme-toggle.tsx";

export const headerLink =
  "flex h-8 items-center whitespace-nowrap rounded-lg px-2 xl:px-3 text-ui font-medium text-muted-foreground outline-none transition-colors duration-instant hover:text-foreground focus-key:text-foreground focus-key:focus-underline aria-[current=page]:text-foreground";

export type SiteHeaderProps = {
  /** `"bar"` (default) is the full-width sticky docs header; `"floating"` is the rounded glass pill for landing pages. */
  variant?: "bar" | "floating";
};

export function SiteHeader(props: SiteHeaderProps = {}) {
  const floating = () => props.variant === "floating";
  const location = useLocation();
  const current = (href: string) => {
    const path = location.pathname.replace(/(.)\/$/, "$1");
    return href !== "/" && (path === href || path.startsWith(href + "/"));
  };
  let header: HTMLElement | undefined;
  let navEl: HTMLElement | undefined;
  let indicatorEl: HTMLSpanElement | undefined;

  onSettled(() => {
    // Frosted once the page scrolls under it (styles/quartzdocs.css).
    const sync = () => header?.toggleAttribute("data-scrolled", scrollY > 0);
    sync();
    addEventListener("scroll", sync, { passive: true });
    return () => removeEventListener("scroll", sync);
  });

  // Sliding pill hover indicator on the floating landing header.
  onSettled(() => {
    if (!floating() || !navEl || !indicatorEl) return;
    const nav = navEl;
    const indicator = indicatorEl;
    const move = (el: HTMLElement | null) => {
      if (!el) {
        indicator.style.opacity = "0";
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      indicator.style.transform = `translate3d(${rect.left - navRect.left}px, 0, 0)`;
      indicator.style.width = `${rect.width}px`;
      indicator.style.opacity = "1";
    };
    const onOver = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>("a, button");
      if (target && nav.contains(target)) move(target);
    };
    const onLeave = () => move(null);
    nav.addEventListener("pointerover", onOver);
    nav.addEventListener("pointerleave", onLeave);
    return () => {
      nav.removeEventListener("pointerover", onOver);
      nav.removeEventListener("pointerleave", onLeave);
    };
  });

  const navContent = () => (
    <>
      <Show when={floating()}>
        <span
          ref={(el) => (indicatorEl = el)}
          aria-hidden="true"
          class="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-foreground/[0.06] opacity-0 transition-[transform,width,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        />
      </Show>
      {HeaderNav ? (
        <HeaderNav
          links={config.links}
          linkClass={
            floating()
              ? "relative z-10 flex h-8 items-center whitespace-nowrap rounded-full px-3 text-ui font-medium text-foreground/72 outline-none transition-colors duration-instant hover:text-foreground focus-key:text-foreground focus-key:focus-underline aria-[current=page]:text-foreground"
              : headerLink
          }
          isCurrent={current}
        />
      ) : (
        <For each={config.links}>
          {(link) => (
            <a
              href={link.href}
              aria-current={current(link.href) ? "page" : undefined}
              class={
                floating()
                  ? "relative z-10 flex h-8 items-center whitespace-nowrap rounded-full px-3 text-ui font-medium text-foreground/72 outline-none transition-colors duration-instant hover:text-foreground focus-key:text-foreground focus-key:focus-underline aria-[current=page]:text-foreground"
                  : headerLink
              }
            >
              {link.title}
            </a>
          )}
        </For>
      )}
    </>
  );

  return (
    <header
      ref={(el) => (header = el)}
      data-site-header
      data-variant={floating() ? "floating" : "bar"}
      class={
        floating()
          ? "pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-3.5 sm:px-6 lg:px-10"
          : "sticky top-0 z-40 h-14 shrink-0 bg-background"
      }
    >
      <div
        class={
          floating()
            ? "pointer-events-auto mx-auto flex h-[62px] w-full max-w-[1280px] items-center justify-between gap-3 rounded-[18px] bg-background/78 px-4 shadow-[inset_0_0_0_1px_var(--border-strong),0_12px_34px_-22px_oklch(0%_0_0/0.48)] backdrop-blur-xl transition-colors duration-200 sm:px-5 [[data-scrolled]_&]:bg-background/90"
            : [
                "flex h-full w-full items-center gap-2 ps-4 pe-2 lg:px-5",
                config.layout === "centered" && "mx-auto max-w-(--docs-frame)",
              ]
        }
      >
        <a
          href="/"
          class="-ms-1 flex h-8 shrink-0 items-center gap-2.5 rounded-lg ps-1 pe-2 text-[15px] font-semibold tracking-tight outline-none focus-key:focus-underline"
        >
          <Mark svg={config.logo} class="size-6" />
          <span class="max-[320px]:sr-only">{config.title}</span>
        </a>
        <nav
          ref={(el) => (navEl = el)}
          aria-label="Main"
          class={
            floating()
              ? "relative flex items-center gap-0.5 py-1 max-md:hidden"
              : "flex items-center gap-0.5 max-md:hidden xl:ms-4"
          }
        >
          {navContent()}
        </nav>
        <div
          class={
            floating()
              ? "flex shrink-0 items-center gap-1 xl:gap-1.5"
              : "ms-auto flex items-center gap-1 xl:gap-1.5"
          }
        >
          <Search />
          <Show when={floating()}>
            <span aria-hidden="true" class="mx-1 h-4 w-px bg-border max-lg:hidden" />
          </Show>
          <Show when={config.github}>
            {(href) => (
              <a href={href()} aria-label="GitHub" class={`${iconLink} max-lg:hidden`}>
                <GithubIcon class="size-4" />
              </a>
            )}
          </Show>
          {HeaderActions && <HeaderActions />}
          <ThemeMenu />
          <MobileNav />
          {HeaderEnd && <HeaderEnd linkClass={headerLink} />}
          <Show when={config.cta}>
            {(cta) => (
              <a
                href={cta().href}
                class={
                  floating()
                    ? "ms-1.5 flex h-9 items-center whitespace-nowrap rounded-full bg-foreground px-4 text-ui font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline max-lg:hidden"
                    : "ms-2 flex h-8 items-center whitespace-nowrap rounded-lg bg-foreground px-3.5 text-ui-lg font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline max-lg:hidden"
                }
              >
                {cta().title}
              </a>
            )}
          </Show>
        </div>
      </div>
    </header>
  );
}
