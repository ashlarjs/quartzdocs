// Apps type-check this file from source, so the virtual module types ride along here.
// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./virtual.d.ts" />
// Runtime side: the site index the preset generated, and lookups on it.

import site from "virtual:quartzdocs/site";
import type { DocsPage } from "./types.ts";

export { site };
export const config = site.config;
export const pages = site.pages;

/** "/docs/x/" and "/docs/x" are the same page. */
const normalize = (pathname: string) => pathname.replace(/(.)\/+$/, "$1");

export function pageAt(pathname: string): DocsPage | undefined {
  const path = normalize(pathname);
  return pages.find((p) => p.url === path);
}

export type SidebarGroup = { title: string; icon?: string; pages: DocsPage[] };

/** Pages by group, in sidebar order. */
export function sidebarGroups(): SidebarGroup[] {
  const groups: SidebarGroup[] = [];
  for (const page of pages) {
    let group = groups.at(-1);
    if (group?.title !== page.group) {
      group = {
        title: page.group,
        icon: config.groups.find((g) => g.title === page.group)?.icon,
        pages: [],
      };
      groups.push(group);
    }
    group.pages.push(page);
  }
  return groups;
}

/** The pages before and after, in sidebar order. */
export function neighbours(pathname: string): { prev?: DocsPage; next?: DocsPage } {
  const i = pages.findIndex((p) => p.url === normalize(pathname));
  if (i < 0) return {};
  return { prev: pages[i - 1], next: pages[i + 1] };
}
