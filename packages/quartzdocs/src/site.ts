// Apps type-check this file from source, so the virtual module types ride along here.
// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./virtual.d.ts" />
// Runtime side: the site index the preset generated, and lookups on it.

import meta from "virtual:quartzdocs/meta";
import site from "virtual:quartzdocs/site";
import { docsPath } from "./locale.ts";
import type { DocsPage, PageMeta } from "./types.ts";

export { site };
export const config = site.config;
export const pages = site.pages;

/** "/docs/x/", "/docs/x" and, with i18n, "/ja/docs/x" are the same page. */
const normalize = (pathname: string) => docsPath(pathname).replace(/(.)\/+$/, "$1");

export function pageAt(pathname: string): DocsPage | undefined {
  const path = normalize(pathname);
  return pages.find((p) => p.url === path);
}

const EMPTY: PageMeta = { description: "", toc: [] };

/** The page's description and outline. They load with the page, not with the site index. */
export async function pageMeta(pathname: string): Promise<PageMeta> {
  const load = meta[normalize(pathname)];
  return load ? (await load()).default : EMPTY;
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
