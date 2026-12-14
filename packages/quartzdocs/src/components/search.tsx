// Header search button and ⌘K / "/" shortcuts. The dialog and the search index
// load on first open (search-dialog.tsx). Ported from AshlarUI's docs site
// (apps/docs/components/site/search.tsx).

import { createSignal, lazy, Loading, onSettled, Show } from "solid-js";
import { SearchButton } from "../ui/components/search-button.tsx";

const SearchDialog = lazy(() => import("./search-dialog.tsx"));

export function Search() {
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
        label="Search docs"
        onClick={() => show(true)}
        onPointerEnter={() => void import("./search-dialog.tsx")}
        class="[&]:shadow-none max-xl:w-8! max-xl:justify-center! max-xl:bg-transparent max-xl:px-0! max-xl:hover:bg-secondary max-xl:[&>span]:hidden xl:w-56 xl:bg-shell xl:shadow-[inset_0_0_0_1px_var(--border)]!"
      />
      <Show when={used()}>
        <Loading>
          <SearchDialog open={open()} onOpenChange={show} />
        </Loading>
      </Show>
    </>
  );
}
