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

export function SiteHeader() {
  const location = useLocation();
  const current = (href: string) => {
    const path = location.pathname.replace(/(.)\/$/, "$1");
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
      class="sticky top-0 z-40 h-14 shrink-0 bg-background"
    >
      <div
        class={[
          "flex h-full w-full items-center gap-2 ps-4 pe-2 lg:px-5",
          config.layout === "centered" && "mx-auto max-w-(--docs-frame)",
        ]}
      >
        <a
          href="/"
          class="-ms-1 flex h-8 items-center gap-2 rounded-lg ps-1 pe-2 text-base font-semibold tracking-tight outline-none focus-key:focus-underline"
        >
          <Mark svg={config.logo} class="size-6" />
          <span class="max-[320px]:sr-only">{config.title}</span>
        </a>
        <nav aria-label="Main" class="flex items-center gap-0.5 max-md:hidden xl:ms-4">
          {HeaderNav ? (
            <HeaderNav links={config.links} linkClass={headerLink} isCurrent={current} />
          ) : (
            <For each={config.links}>
              {(link) => (
                <a
                  href={link.href}
                  aria-current={current(link.href) ? "page" : undefined}
                  class={headerLink}
                >
                  {link.title}
                </a>
              )}
            </For>
          )}
        </nav>
        <div class="ms-auto flex items-center gap-1 xl:gap-1.5">
          <Search />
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
                class="ms-2 flex h-8 items-center whitespace-nowrap rounded-lg bg-foreground px-3.5 text-ui-lg font-medium text-background outline-none transition-opacity duration-instant hover:opacity-90 focus-key:focus-underline max-lg:hidden"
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
