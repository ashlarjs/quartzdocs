/* Shared pieces of the loading indicators. Generated from loading.dev (MIT). See THIRD_PARTY_NOTICES.md. */
import type { JSX } from "@solidjs/web";
import { cn } from "../../lib/utils";

export const DEFAULT_SIZE = 20;
export const STEP_VAR = "--ld-step";
export const SIZE = "var(--ld-size, 20px)";

export interface SpinnerProps {
  class?: string;
  /** Any CSS colour. Defaults to the current text colour. */
  color?: string;
  /** One cycle in ms. Each indicator has its own default. */
  duration?: number;
  playState?: "paused" | "running";
  /** Width and height in px. */
  size?: number;
  /** Announced as a status. Leave it out when text beside the indicator already says what is happening. */
  label?: string;
}

export type Easing = "linear" | "ease-in-out" | "stacked";
export const DEFAULT_EASING: Easing = "linear";
export interface EasingProps {
  easing?: Easing;
}

export type Cap = "flat" | "round";
export const DEFAULT_CAP: Cap = "round";
export interface CapProps {
  cap?: Cap;
}

export function linecap(cap: Cap = DEFAULT_CAP): "butt" | "round" {
  return cap === "flat" ? "butt" : "round";
}

export function spinClass(name: string, easing: Easing = DEFAULT_EASING): string {
  const base = `ld-${name}-spin`;
  return easing === "linear" ? base : `${base} ${base}-${easing}`;
}

export function cssVars(vars: JSX.CSSProperties & Record<`--ld-${string}`, number | string>): JSX.CSSProperties {
  return vars;
}

export function step(index: number): JSX.CSSProperties {
  return { [STEP_VAR]: String(index) };
}

/** Root attributes: class, size/colour/timing variables and the accessible role. Getters keep them reactive. */
export function spinnerRoot(name: string, props: SpinnerProps) {
  return {
    get role() {
      return props.label ? "status" : "presentation";
    },
    get "aria-label"() {
      return props.label;
    },
    get "aria-hidden"() {
      return props.label ? undefined : ("true" as const);
    },
    get class() {
      return cn(`ld-${name}`, props.class);
    },
    get style(): JSX.CSSProperties {
      return {
        "--ld-size": `${props.size ?? DEFAULT_SIZE}px`,
        ...(props.color === undefined ? null : { color: props.color }),
        ...(props.duration === undefined ? null : { "--ld-duration": `${props.duration}ms` }),
        ...(props.playState === undefined ? null : { "--ld-play-state": props.playState }),
      };
    },
  };
}
