import { createContext, useContext } from "solid-js";

/**
 * Shared height scale for form controls, the same steps as Button:
 * `xs` 24px, `sm` 28px, `default` 32px, `lg` 36px. A Field (or a compound root)
 * publishes its size with `<ControlSizeContext value="sm">` and the controls
 * inside read it, so one prop sizes a whole row. A control's own `size` wins.
 */
export type ControlSize = "xs" | "sm" | "default" | "lg";

export const ControlSizeContext = createContext<ControlSize | null>(null);

/** The control's own size, else the nearest provider's, else `fallback`. Call inside a reactive scope. */
export function useControlSize<S extends string = ControlSize>(
  own: () => S | null | undefined,
  fallback: S = "default" as S,
): () => S {
  const inherited = useContext(ControlSizeContext);
  return () => (own() ?? (inherited as S | null) ?? fallback) as S;
}
