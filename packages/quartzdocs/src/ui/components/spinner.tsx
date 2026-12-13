import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { cn } from "../lib/utils";

export type SpinnerProps = Omit<JSX.SvgSVGAttributes<SVGSVGElement>, "children" | "width" | "height" | "viewBox"> & {
  /** Width and height in px. */
  size?: number;
  /** Announced to screen readers as a status. Leave it out when text beside it already says what is happening. */
  label?: string;
};

/**
 * A small arc turning on a faint ring, in the text colour. Under reduced motion it still turns,
 * since it is the only sign that work goes on, but three times slower.
 */
export function Spinner(props: SpinnerProps) {
  const rest = omit(props, "class", "size", "label");
  return (
    <svg
      data-slot="spinner"
      viewBox="0 0 16 16"
      width={props.size ?? 14}
      height={props.size ?? 14}
      role={props.label ? "status" : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : "true"}
      class={cn("inline-block shrink-0 animate-spin align-middle [animation-duration:750ms] motion-reduce:[animation-duration:2400ms]", props.class)}
      {...rest}
    >
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-opacity="0.2" stroke-width="2" />
      <path d="M8 2a6 6 0 0 1 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  );
}
