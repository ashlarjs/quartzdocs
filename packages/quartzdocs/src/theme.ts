// Light, dark or the system's choice, kept in localStorage. From AshlarUI's docs
// site (apps/docs/lib/theme.ts), without the accent picker.

export const THEME_KEY = "theme";
export type ThemeMode = "light" | "dark" | "system";

/** Runs before paint (inlined in <head>), so the page never flashes the wrong theme. */
export const themeScript = `(function(){
  var scheme = matchMedia("(prefers-color-scheme: dark)");
  function sync() {
    try {
      var mode = localStorage.getItem("${THEME_KEY}") || "system";
      var dark = mode === "dark" || (mode === "system" && scheme.matches);
      var root = document.documentElement;
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    } catch (_) {}
  }
  sync();
  scheme.addEventListener("change", sync);
})()`;

export function isDark() {
  return document.documentElement.classList.contains("dark");
}

/** Crossfade into the new theme where the browser can, instead of a hard cut. */
export function applyTheme(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Private mode: the choice lasts for this page.
  }
  const change = () => {
    const dark =
      mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return change();
  doc.documentElement.dataset.vt = "theme";
  const t = doc.startViewTransition(change) as { finished: Promise<void> };
  void t.finished.finally(() => delete doc.documentElement.dataset.vt);
}
