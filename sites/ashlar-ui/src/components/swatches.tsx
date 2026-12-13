import { For, Match, Switch } from "solid-js";

// The theme's tokens drawn live, after AshlarUI's components/astro/Swatches.astro.
// Class names are written out in full so Tailwind finds them.

const ROLES = [
  {
    group: "Surfaces",
    tokens: ["background", "card", "popover", "surface-sunken", "surface-standout", "shell"],
  },
  { group: "Text", tokens: ["foreground", "muted-foreground", "fg-tertiary", "fg-disabled"] },
  {
    group: "Accent",
    tokens: [
      "primary",
      "primary-hover",
      "primary-active",
      "primary-subtle",
      "primary-border",
      "primary-text",
      "ring",
      "selection",
    ],
  },
  { group: "Fills", tokens: ["fill-hover", "fill-active", "fill-strong"] },
  {
    group: "Status",
    tokens: [
      "success",
      "success-subtle",
      "success-text",
      "warning",
      "warning-subtle",
      "warning-text",
      "destructive",
      "destructive-subtle",
      "destructive-text",
      "info",
      "info-subtle",
      "info-text",
    ],
  },
  {
    group: "Borders",
    tokens: ["border", "border-subtle", "border-strong", "border-control", "input"],
  },
  {
    group: "Charts",
    tokens: [
      "chart-1",
      "chart-2",
      "chart-3",
      "chart-4",
      "chart-5",
      "chart-6",
      "chart-7",
      "chart-8",
    ],
  },
];

const SHADOWS = [
  { name: "raised", use: "Resting cards, tables, controls", class: "shadow-raised" },
  { name: "pressed", use: "Pressed controls", class: "shadow-pressed" },
  { name: "primary", use: "Primary buttons", class: "shadow-primary" },
  { name: "well", use: "Fields and tracks", class: "shadow-well" },
  { name: "surface", use: "Popovers and menus", class: "shadow-surface" },
  { name: "chip", use: "Keys and small chips", class: "shadow-chip" },
];

const RADII = [
  { name: "xs", class: "rounded-xs" },
  { name: "sm", class: "rounded-sm" },
  { name: "md", class: "rounded-md" },
  { name: "lg", class: "rounded-lg" },
  { name: "xl", class: "rounded-xl" },
  { name: "2xl", class: "rounded-2xl" },
  { name: "3xl", class: "rounded-3xl" },
];

const SIZES = [
  { class: "text-ui-2xs", label: "10px" },
  { class: "text-ui-xs", label: "11px" },
  { class: "text-ui-sm", label: "12px" },
  { class: "text-ui", label: "13px · default" },
  { class: "text-ui-lg", label: "14px" },
];

export function Swatches(props: { part: "colors" | "shadows" | "radius" | "type" }) {
  return (
    <div data-slot="swatches" class="not-typeset flex flex-col gap-5">
      <Switch>
        <Match when={props.part === "colors"}>
          <For each={ROLES}>
            {(role) => (
              <div class="flex flex-col gap-2">
                <div class="text-ui-sm font-medium text-muted-foreground">{role.group}</div>
                <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <For each={role.tokens}>
                    {(token) => (
                      <div class="flex items-center gap-2.5 rounded-lg bg-card p-1.5 pe-2.5 shadow-raised">
                        <span
                          class="size-8 shrink-0 rounded-md shadow-[inset_0_0_0_1px_var(--border)]"
                          style={{ background: `var(--${token})` }}
                        />
                        <code class="truncate font-mono text-ui-xs">{token}</code>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            )}
          </For>
        </Match>
        <Match when={props.part === "shadows"}>
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <For each={SHADOWS}>
              {(s) => (
                <div
                  class={`flex h-24 flex-col items-center justify-center gap-1 rounded-xl bg-card ${s.class}`}
                >
                  <code class="font-mono text-ui-xs">shadow-{s.name}</code>
                  <span class="text-ui-xs text-muted-foreground">{s.use}</span>
                </div>
              )}
            </For>
          </div>
        </Match>
        <Match when={props.part === "radius"}>
          <div class="flex flex-wrap gap-4">
            <For each={RADII}>
              {(r) => (
                <div class="flex flex-col items-center gap-1.5">
                  <div class={`size-14 bg-fill-active ${r.class}`} />
                  <code class="font-mono text-ui-xs text-muted-foreground">{r.name}</code>
                </div>
              )}
            </For>
          </div>
          <div class="frame-xl frame-p-1.5 inline-flex w-fit gap-1.5 bg-muted">
            <div class="rounded-inner bg-card px-4 py-2 text-ui shadow-raised">rounded-inner</div>
            <div class="rounded-inner bg-card px-4 py-2 text-ui shadow-raised">inside frame-xl</div>
          </div>
        </Match>
        <Match when={props.part === "type"}>
          <div class="flex flex-col gap-2">
            <For each={SIZES}>
              {(size) => (
                <div class="flex items-baseline gap-4 border-b border-border-subtle pb-2">
                  <code class="w-28 shrink-0 font-mono text-ui-xs text-muted-foreground">
                    {size.class}
                  </code>
                  <span class={size.class}>The quick brown fox · {size.label}</span>
                </div>
              )}
            </For>
          </div>
        </Match>
      </Switch>
    </div>
  );
}
