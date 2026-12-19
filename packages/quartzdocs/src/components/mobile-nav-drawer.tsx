// The drawer behind MobileNav (mobile-nav.tsx), loaded on first open: the
// drawer's motion code only ships to people who open it.

import { For } from "solid-js";
import { useDocsLabels, useHref } from "../locale.ts";
import { config } from "../site.ts";
import { Button } from "../ui/components/button.tsx";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from "../ui/components/drawer.tsx";
import { XIcon } from "../ui/icons/index.tsx";
import { Mark } from "./icons.tsx";
import { DocsNav } from "./sidebar.tsx";

export default function MobileNavDrawer(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const setOpen = (open: boolean) => props.onOpenChange(open);
  const href = useHref();
  const labels = useDocsLabels();
  return (
    <Drawer open={props.open} onOpenChange={setOpen}>
      <DrawerContent showClose={false} class="max-w-80 border border-border/60">
        <div class="flex items-center gap-2 border-b border-border/60 p-3 ps-4">
          <Mark svg={config.logo} class="size-5.5" />
          <DrawerTitle class="text-ui-lg font-semibold tracking-tight">{config.title}</DrawerTitle>
          <DrawerClose
            as={Button}
            variant="ghost"
            size="icon-sm"
            aria-label={labels().closeNavigation}
            class="ms-auto"
          >
            <XIcon />
          </DrawerClose>
        </div>
        <DrawerBody class="flex min-h-0 flex-1 flex-col p-0 pt-2">
          <div class="flex flex-wrap gap-1 px-3 pb-2">
            <For each={config.links}>
              {(link) => (
                <a
                  href={href(link.href)}
                  onClick={() => setOpen(false)}
                  class="flex h-8 items-center rounded-lg bg-secondary px-3 text-ui font-medium"
                >
                  {link.title}
                </a>
              )}
            </For>
          </div>
          <DocsNav onNavigate={() => setOpen(false)} />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
