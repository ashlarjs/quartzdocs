// Site header: mark and title, section links, search, GitHub, theme, and an optional
// primary link. A site's `header` module can add to it (HeaderSlots). Ported from AshlarUI's docs site (components/astro/Header.astro).

import { useLocation } from "@solidjs/router";
import { For, onSettled, Show } from "solid-js";
import { docsPath, useDocsLabels, useHref } from "../locale.ts";
import { config } from "../site.ts";
import { GithubStars } from "./github-stars.tsx";
import { Mark } from "./icons.tsx";
import { MobileNav } from "./mobile-nav.tsx";
import { Search } from "./search.tsx";
import {
  HeaderActions,
  HeaderEnd,
  HeaderNav,
  ThemeMenu as SiteThemeMenu,
} from "virtual:quartzdocs/header";
import { ThemeMenu } from "./theme-menu.tsx";

export const headerLink =
  "flex h-8 items-center whitespace-nowrap rounded-lg px-2 xl:px-3 text-ui font-medium text-muted-foreground outline-none transition-colors duration-instant hover:text-foreground focus-key:text-foreground focus-key:focus-underline aria-[current=page]:text-foreground";

/** A section link in the header. */
export const headerNavLink =
  "flex h-8 items-center whitespace-nowrap rounded-lg px-2.5 xl:px-3 text-ui font-medium text-foreground/85 outline-none transition-colors duration-instant hover:text-foreground focus-key:text-foreground focus-key:focus-underline aria-[current=page]:text-foreground";

export type SiteHeaderProps = {
  /**
   * Lies over the page's top (a landing hero) with no background; once the page scrolls it
   * settles into a centered, fully rounded frosted bar (styles/quartzdocs.css).
   */
  transparent?: boolean;
};

export function SiteHeader(props: SiteHeaderProps = {}) {
  const location = useLocation();
  const href = useHref();
  const labels = useDocsLabels();
  const current = (href: string) => {
    const path = docsPath(location.pathname).replace(/(.)\/$/, "$1");
    return href !== "/" && (path === href || path.startsWith(href + "/"));
  };
  let header: HTMLElement | undefined;
  onSettled(() => {
    // Frosted once the page scrolls under it (styles/quartzdocs.css).
    const sync = () => header?.toggleAttribute("data-scrolled", scrollY > 0);
    sync();
    addEventListener("scroll", sync, { passive: true });
    return () => removeEventListener("scroll", sync);
  });

  return (
    <header
      ref={(el) => (header = el)}
      data-site-header
      data-transparent={props.transparent ? "" : undefined}
      class={[
        "group/header top-0 z-40 h-14 shrink-0",
        props.transparent ? "fixed inset-x-0 bg-transparent" : "sticky bg-background",
      ]}
    >
      <div
        class={[
          "flex h-full w-full items-center gap-2 ps-4 pe-2 lg:px-5",
          config.layout === "centered" && "mx-auto max-w-(--docs-frame)",
        ]}
      >
        <a
          href={href("/")}
          aria-label={labels().home(config.title)}
          class="-ms-1 flex h-full shrink-0 items-center gap-2 rounded-lg ps-1 pe-1.5 text-[15px] font-semibold tracking-[-0.02em] outline-none transition-opacity duration-instant hover:opacity-70 focus-key:focus-underline"
        >
          <Mark svg={config.logo} class="size-[18px]" />
          <span class="max-[320px]:sr-only">{config.title}</span>
        </a>
        <nav
          aria-label={labels().mainNavigation}
          class="flex items-center gap-0.5 max-md:hidden xl:ms-5"
        >
          {HeaderNav ? (
            <HeaderNav links={config.links} linkClass={headerNavLink} isCurrent={current} />
          ) : (
            <For each={config.links}>
              {(link) => (
                <a
                  href={href(link.href)}
                  aria-current={current(link.href) ? "page" : undefined}
                  class={headerNavLink}
                >
                  {link.title}
                </a>
              )}
            </For>
          )}
        </nav>
        <div class="ms-auto flex items-center gap-1">
          <Search />
          <Show when={config.github}>
            {(href) => <GithubStars href={href()} class="ms-1 me-0.5 max-lg:hidden" />}
          </Show>
          {HeaderActions && <HeaderActions />}
          {SiteThemeMenu ? <SiteThemeMenu /> : <ThemeMenu />}
          <MobileNav />
          {HeaderEnd && <HeaderEnd linkClass={headerLink} />}
          <Show when={config.cta}>
            <span aria-hidden="true" class="mx-1.5 h-5 w-px shrink-0 bg-border max-md:hidden" />
          </Show>
          <Show when={config.cta}>
            {(cta) => (
              <a
                href={href(cta().href)}
                data-header-cta
                class="flex h-8 items-center whitespace-nowrap rounded-full bg-foreground px-4 text-ui font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline max-md:hidden"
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
