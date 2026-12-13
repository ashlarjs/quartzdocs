// The docs navigation in a drawer, below the md breakpoint. After AshlarUI's
// docs site (components/site/mobile-nav.tsx).

import { createSignal, For } from "solid-js";
import { config } from "../site.ts";
import { Button } from "../ui/components/button.tsx";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "../ui/components/drawer.tsx";
import { PanelRightIcon, XIcon } from "../ui/icons/index.tsx";
import { Mark } from "./icons.tsx";
import { DocsNav } from "./sidebar.tsx";

export function MobileNav() {
  const [open, setOpen] = createSignal(false);
  return (
    <Drawer open={open()} onOpenChange={setOpen}>
      <DrawerTrigger
        as={Button}
        variant="ghost"
        size="icon-sm"
        aria-label="Open navigation"
        class="md:hidden"
      >
        <PanelRightIcon />
      </DrawerTrigger>
      <DrawerContent showClose={false} class="max-w-80 border border-border/60">
        <div class="flex items-center gap-2 border-b border-border/60 p-3 ps-4">
          <Mark svg={config.logo} class="size-5.5" />
          <DrawerTitle class="text-ui-lg font-semibold tracking-tight">{config.title}</DrawerTitle>
          <DrawerClose
            as={Button}
            variant="ghost"
            size="icon-sm"
            aria-label="Close navigation"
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
                  href={link.href}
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
