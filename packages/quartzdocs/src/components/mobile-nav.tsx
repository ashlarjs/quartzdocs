// The docs navigation in a drawer, below the md breakpoint. The button ships
// with the page; the drawer (mobile-nav-drawer.tsx) loads on first open. After
// AshlarUI's docs site (components/site/mobile-nav.tsx).

import { createSignal, lazy, Loading, Show } from "solid-js";
import { useDocsLabels } from "../locale.ts";
import { Button } from "../ui/components/button.tsx";
import { PanelRightIcon } from "../ui/icons/index.tsx";

const MobileNavDrawer = lazy(() => import("./mobile-nav-drawer.tsx"));

export function MobileNav() {
  const labels = useDocsLabels();
  const [open, setOpen] = createSignal(false);
  const [used, setUsed] = createSignal(false);
  let trigger: HTMLButtonElement | undefined;
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) trigger?.focus();
  };
  return (
    <>
      <Button
        ref={(el: HTMLButtonElement) => (trigger = el)}
        variant="ghost"
        size="icon-sm"
        aria-label={labels().openNavigation}
        aria-haspopup="dialog"
        aria-expanded={open() ? "true" : "false"}
        class="md:hidden"
        onPointerEnter={() => void import("./mobile-nav-drawer.tsx")}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
      >
        <PanelRightIcon />
      </Button>
      <Show when={used()}>
        <Loading>
          <MobileNavDrawer open={open()} onOpenChange={change} />
        </Loading>
      </Show>
    </>
  );
}
