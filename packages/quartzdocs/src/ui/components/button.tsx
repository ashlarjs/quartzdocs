import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { cva, type VariantProps } from "class-variance-authority";
import { useControlSize } from "../core/control-size";
import { WithTooltip, useInTooltip, type TooltipProps } from "./tooltip";
import { cn } from "../lib/utils";

// Native desktop density: 32px default, 13px label, flat fills, and hover changes only the fill.
// A press dips the button to 0.97 (icon buttons 0.94), so the hand feels the click. An icon marked data-icon="inline-start" or
// "inline-end" takes 2px off that side's padding so the label and glyph look centred.

export const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-control text-ui font-medium whitespace-nowrap transition-[box-shadow,background-color,color,opacity,scale] duration-150 ease-out active:scale-97 motion-reduce:active:scale-100 outline-none select-none disabled:pointer-events-none disabled:opacity-64 aria-invalid:ring-2 aria-invalid:ring-destructive/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='opacity-'])]:opacity-80",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-primary hover:bg-primary-hover active:bg-primary-active focus-gap-primary focus-key:focus-border-solid",
        secondary: "bg-secondary text-secondary-foreground hover:bg-foreground/6 aria-expanded:bg-foreground/6 focus-key:focus-border",
        outline:
          "bg-transparent text-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-secondary aria-expanded:bg-secondary focus-key:shadow-[inset_0_0_0_1px_var(--focus-border)]",
        ghost: "text-foreground hover:bg-secondary aria-expanded:bg-secondary focus-key:focus-border",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive-hover focus-gap-destructive focus-key:focus-border-solid",
        link: "rounded-md text-primary-text underline-offset-4 hover:underline focus-key:focus-underline",
        inverse: "bg-foreground text-background hover:bg-foreground/85 focus-gap-foreground focus-key:focus-border-solid",
        glass: "bg-card/70 text-foreground shadow-raised backdrop-blur-xl hover:bg-card aria-expanded:bg-card focus-key:focus-border",
      },
      size: {
        default: "h-8 gap-1.5 px-3 has-data-[icon=inline-end]:pe-2.5 has-data-[icon=inline-start]:ps-2.5",
        xs: "h-6 gap-1 rounded-control-sm px-2 text-ui-xs has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-7 gap-1.5 rounded-control-md px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-2 px-3.5 text-ui-lg has-data-[icon=inline-end]:pe-3 has-data-[icon=inline-start]:ps-3",
        xl: "h-11 gap-2 px-5 text-ui-lg has-data-[icon=inline-end]:pe-4.5 has-data-[icon=inline-start]:ps-4.5",
        icon: "size-8 active:scale-94",
        "icon-xs": "size-6 rounded-control-sm active:scale-94 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-7 rounded-control-md active:scale-94",
        "icon-lg": "size-9 active:scale-94",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;
type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

export type ButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  /** Falls back to the nearest ControlSizeContext, then `default`. */
  size?: ButtonSize;
  /**
   * Shown on hover and keyboard focus. An icon-size button shows its `aria-label` by default, since
   * the glyph alone may not say what it does; pass `false` for glyphs the context already explains
   * (a close ×, a stepper's + and −).
   */
  tooltip?: JSX.Element | false;
  tooltipSide?: TooltipProps["side"];
};

const isIconSize = (size: ButtonSize) => size.startsWith("icon");

export function Button(props: ButtonProps) {
  const size = useControlSize<ButtonSize>(() => props.size);
  const variant = () => props.variant ?? "default";
  const rest = omit(props, "class", "variant", "size", "tooltip", "tooltipSide");
  // Already a Tooltip's trigger (`<TooltipTrigger as={Button}>`): that tooltip is the one.
  const nested = useInTooltip();
  const tip = () => {
    if (props.tooltip === false || nested) return undefined;
    return props.tooltip ?? (isIconSize(size()) ? props["aria-label"] : undefined);
  };
  const cls = () => cn(buttonVariants({ variant: variant(), size: size() }), props.class);
  return (
    <WithTooltip
      tip={tip()}
      tipSide={props.tooltipSide}
      type="button"
      data-slot="button"
      data-variant={variant()}
      data-size={size()}
      {...rest}
      class={cls()}
    />
  );
}
