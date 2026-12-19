// Header search button and ⌘K / "/" shortcuts. The dialog and the search index
// load on first open (search-dialog.tsx). Ported from AshlarUI's docs site
// (apps/docs/components/site/search.tsx).

import { createSignal, lazy, Loading, onSettled, Show } from "solid-js";
import { useDocsLabels } from "../locale.ts";
import { SearchButton } from "../ui/components/search-button.tsx";
import { TooltipKbd } from "../ui/components/tooltip.tsx";

const SearchDialog = lazy(() => import("./search-dialog.tsx"));

export function Search() {
  const labels = useDocsLabels();
  const [open, setOpen] = createSignal(false);
  const [used, setUsed] = createSignal(false);

  const show = (next: boolean) => {
    if (next) setUsed(true);
    setOpen(next);
  };

  onSettled(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show(!open());
      } else if (
        e.key === "/" &&
        !open() &&
        !(e.target as HTMLElement).closest("input, textarea, [contenteditable]")
      ) {
        e.preventDefault();
        show(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <SearchButton
        label={labels().searchDocs}
        tooltip={
          <>
            {labels().searchDocs}
            <TooltipKbd>⌘K</TooltipKbd>
          </>
        }
        onClick={() => show(true)}
        onPointerEnter={() => void import("./search-dialog.tsx")}
        class="w-8! justify-center! rounded-full! bg-transparent px-0! text-foreground/85 [&]:shadow-none hover:bg-foreground/[0.07] hover:text-foreground [&>span]:hidden"
      />
      <Show when={used()}>
        <Loading>
          <SearchDialog open={open()} onOpenChange={show} />
        </Loading>
      </Show>
    </>
  );
}
