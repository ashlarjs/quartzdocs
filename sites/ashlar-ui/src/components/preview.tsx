import { createSignal, Loading, onSettled, Show, type ParentProps } from "solid-js";

/**
 * The live demo above a component page and each example: the component on a plain surface.
 * `client` renders the demo in the browser only, after hydration, for components that
 * cannot render on the server yet (see SSR_UNSAFE in scripts/generate.ts).
 */
export function Preview(props: ParentProps<{ dir?: "ltr" | "rtl"; client?: boolean }>) {
  const [mounted, setMounted] = createSignal(false);
  onSettled(() => {
    setMounted(true);
  });
  return (
    <div
      data-slot="preview"
      dir={props.dir}
      class="not-typeset flex min-h-60 items-center justify-center overflow-x-auto rounded-2xl bg-shell px-6 py-10"
    >
      <Show
        when={!props.client || mounted()}
        fallback={<span class="text-ui-sm text-muted-foreground">Loading demo…</span>}
      >
        <Loading fallback={<span class="text-ui-sm text-muted-foreground">Loading demo…</span>}>
          <div class="flex w-full max-w-xl justify-center">{props.children}</div>
        </Loading>
      </Show>
    </div>
  );
}
