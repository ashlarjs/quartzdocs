/*
 * Marks focus that a pointer caused, so the theme's focus-key: variant can skip it.
 *
 * Browsers match :focus-visible on some pointer focus: always on text fields, and on any element a
 * script focuses after keyboard use, which is what Kobalte triggers and menu items do on hover.
 * Focus that follows a pointer event more recently than a key press gets `data-pointer-focus`
 * until it blurs. Keyboard focus is left alone, so it always shows.
 *
 * One listener set per document, installed the first time `cn` (lib/utils) is imported.
 */

let installed = false;

const NAV_KEYS = new Set([
  "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Home", "End", "PageUp", "PageDown", "Escape", "F6",
]);

export function installFocusModality(doc: Document = document): void {
  if (installed) return;
  installed = true;
  let pointerAt = -1;
  let keyAt = -1;
  const pointer = () => (pointerAt = performance.now());
  const key = (e: KeyboardEvent) => {
    // Only keys that move focus count: typing into a field the pointer focused keeps it quiet.
    if (!NAV_KEYS.has(e.key)) return;
    keyAt = performance.now();
    // A key press after pointer focus makes the current focus a keyboard focus again.
    (doc.activeElement as HTMLElement | null)?.removeAttribute?.("data-pointer-focus");
  };
  const opts = { capture: true, passive: true } as const;
  doc.addEventListener("pointerdown", pointer, opts);
  doc.addEventListener("pointermove", pointer, opts);
  doc.addEventListener("pointerover", pointer, opts);
  doc.addEventListener("keydown", key, opts);
  doc.addEventListener(
    "focusin",
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLElement || el instanceof SVGElement)) return;
      if (pointerAt > keyAt) el.setAttribute("data-pointer-focus", "");
      else el.removeAttribute("data-pointer-focus");
    },
    opts,
  );
  doc.addEventListener(
    "focusout",
    (e) => {
      if (e.target instanceof Element) e.target.removeAttribute("data-pointer-focus");
    },
    opts,
  );
}

if (typeof document !== "undefined") installFocusModality();
