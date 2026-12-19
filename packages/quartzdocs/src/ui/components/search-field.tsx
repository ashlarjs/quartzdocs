import type { JSX } from "@solidjs/web";
import { Show, createSignal, omit } from "solid-js";
import { cva } from "class-variance-authority";
import { useControlSize, type ControlSize } from "../core/control-size";
import { SearchIcon, XIcon } from "../icons";
import { cn, composing } from "../lib/utils";
import { useFieldControl } from "./field";
import { useLabels } from "./locale-provider";
import { Spinner } from "./spinner";

/*
 * A search input: a magnifier at the start, a clear button once there is text, a spinner while
 * results load, and an optional key cap. Escape clears; Enter calls `onSubmit`. For a button that
 * opens a command palette instead, use SearchButton.
 */
const wellVariants = cva(
  "group/search inline-flex w-full min-w-0 items-center bg-background shadow-well transition-[box-shadow,background-color] focus-key-within:focus-border has-[:disabled]:pointer-events-none has-[:disabled]:opacity-64 has-[[aria-invalid=true]]:ring-2 has-[[aria-invalid=true]]:ring-destructive/30 dark:bg-input/32",
  {
    variants: {
      size: {
        xs: "h-6 gap-1 rounded-control-sm ps-1.5 pe-0.5 text-ui-xs [&_[data-slot=search-icon]]:size-3",
        sm: "h-7 gap-1.5 rounded-control-md ps-2 pe-0.5 text-ui [&_[data-slot=search-icon]]:size-3.5",
        default: "h-8 gap-1.5 rounded-lg ps-2.5 pe-1 text-ui [&_[data-slot=search-icon]]:size-4",
        lg: "h-9 gap-2 rounded-lg ps-3 pe-1 text-ui-lg [&_[data-slot=search-icon]]:size-4",
      },
      shape: { default: "", pill: "rounded-full" },
    },
    defaultVariants: { size: "default", shape: "default" },
  },
);

export type SearchFieldProps = Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "size" | "value" | "defaultValue" | "onInput" | "onChange" | "onSubmit" | "type" | "children"> & {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Enter pressed. */
  onSubmit?: (value: string) => void;
  /** Shows a spinner in place of the clear button. */
  loading?: boolean;
  size?: ControlSize;
  shape?: "default" | "pill";
  /** A key cap at the end while empty, e.g. "/" or "⌘K". */
  shortcut?: JSX.Element;
  class?: string;
  inputClass?: string;
};

export function SearchField(props: SearchFieldProps) {
  const labels = useLabels("searchField");
  const field = useFieldControl();
  const size = useControlSize<ControlSize>(() => props.size);
  const [own, setOwn] = createSignal(props.defaultValue ?? "");
  const value = () => props.value ?? own();
  const set = (v: string) => {
    setOwn(v);
    props.onChange?.(v);
  };
  let input!: HTMLInputElement;
  const rest = omit(props, "class", "inputClass", "value", "defaultValue", "onChange", "onSubmit", "loading", "size", "shape", "shortcut", "placeholder");
  const btn = () => (size() === "xs" ? "size-5" : size() === "lg" ? "size-7" : "size-6");
  return (
    <div data-slot="search-field" class={cn(wellVariants({ size: size(), shape: props.shape }), props.class)}>
      <SearchIcon data-slot="search-icon" aria-hidden="true" class="shrink-0 text-muted-foreground" />
      <input
        ref={input}
        type="search"
        role="searchbox"
        id={field.id}
        aria-describedby={field["aria-describedby"]}
        aria-invalid={field["aria-invalid"]}
        aria-busy={props.loading ? "true" : undefined}
        placeholder={props.placeholder ?? labels().searchPlaceholder}
        autocomplete="off"
        spellcheck={false}
        class={cn(
          "h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground/72 [&::-webkit-search-cancel-button]:hidden",
          props.inputClass,
        )}
        value={value()}
        // Mid-composition the text isn't final: report it once the IME commits.
        onInput={(e) => !composing(e) && set(e.currentTarget.value)}
        onCompositionEnd={(e) => set(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (composing(e)) return;
          if (e.key === "Escape" && value()) {
            e.preventDefault();
            e.stopPropagation();
            set("");
          } else if (e.key === "Enter") props.onSubmit?.(value());
        }}
        {...rest}
      />
      <Show
        when={props.loading}
        fallback={
          <Show
            when={value()}
            fallback={<Show when={props.shortcut}><span aria-hidden="true" class="me-1 shrink-0 rounded-sm bg-card px-1 text-ui-xs text-muted-foreground shadow-chip">{props.shortcut}</span></Show>}
          >
            <button
              type="button"
              tabindex={-1}
              aria-label={labels().clearSearch}
              class={cn("grid shrink-0 cursor-pointer place-items-center rounded-control-sm text-muted-foreground hover:bg-secondary hover:text-foreground [&_svg]:size-3.5", btn())}
              onClick={() => {
                set("");
                input.focus();
              }}
            >
              <XIcon />
            </button>
          </Show>
        }
      >
        <span class={cn("grid shrink-0 place-items-center", btn())}>
          <Spinner class="size-3.5 text-muted-foreground" />
        </span>
      </Show>
    </div>
  );
}
