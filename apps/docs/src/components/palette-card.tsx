// One AshlarUI palette as a card: its stops laid on silk, the name in the display serif
// (second word in italic), its collection and line, and the four stops with their hex.
// The silk runs light (top left) to dark (bottom right): words sit in ink on the light end,
// the swatches in paper on the dark end, so both read on every palette.

import type { Palette } from "quartzdocs";
import { For } from "solid-js";

export function PaletteCard(props: {
  palette: Palette;
  index: number;
  size?: "hero" | "tile";
  /** A tile two columns wide: as tall as its row from sm up. */
  wide?: boolean;
  class?: string;
}) {
  const hero = () => props.size === "hero";
  const words = () => {
    const [first, ...rest] = props.palette.name.split(" ");
    return [first, rest.join(" ")] as const;
  };
  return (
    <div
      data-palette={props.palette.id}
      class={[
        "bg-silk relative flex flex-col overflow-hidden text-(--palette-4)",
        hero()
          ? "aspect-[4/5] rounded-[2rem] p-7 sm:p-9"
          : [
              props.wide ? "aspect-[3/2] sm:aspect-auto sm:h-full" : "aspect-[3/4]",
              "rounded-[1.25rem] p-4",
            ],
        props.class,
      ]}
    >
      <div
        class={[
          "flex items-center justify-between font-mono uppercase opacity-70",
          hero() ? "text-[0.6875rem] tracking-[0.22em]" : "text-[0.5625rem] tracking-[0.18em]",
        ]}
      >
        <span>{props.palette.id === "original" ? "AshlarUI default" : "AshlarUI palette"}</span>
        <span>{String(props.index).padStart(2, "0")}/10</span>
      </div>
      <div class={hero() ? "mt-10 flex flex-col gap-3" : "mt-5 flex flex-col gap-1.5"}>
        <span
          class={[
            "font-mono uppercase opacity-70",
            hero() ? "text-[0.6875rem] tracking-[0.22em]" : "text-[0.5625rem] tracking-[0.16em]",
          ]}
        >
          {props.palette.collection}
        </span>
        <h3
          class={[
            "font-serif leading-[0.92] font-normal tracking-[-0.02em]",
            hero() ? "text-6xl sm:text-7xl" : "text-[1.75rem]",
          ]}
        >
          {words()[0]}
          <br />
          <em class="italic">{words()[1]}</em>
        </h3>
        <p
          class={
            hero()
              ? "mt-2 max-w-[22ch] text-ui-lg opacity-80"
              : "text-[0.6875rem] leading-snug opacity-80"
          }
        >
          {props.palette.line}
        </p>
      </div>
      <ul class={["mt-auto flex flex-col self-end", hero() ? "gap-2" : "gap-1"]}>
        <For each={props.palette.stops}>
          {(stop) => (
            <li
              class={[
                "flex items-center rounded-full border border-(--palette-1)/20 bg-(--palette-4)/35 font-mono text-(--palette-1) backdrop-blur-md",
                hero()
                  ? "gap-3 py-1 ps-1 pe-4 text-ui"
                  : "gap-1.5 py-0.5 ps-0.5 pe-2 text-[0.5625rem]",
              ]}
            >
              <span
                class={[
                  "rounded-full border border-(--palette-1)/40",
                  hero() ? "size-6" : "size-3",
                ]}
                style={{ background: stop }}
              />
              {stop}
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}
