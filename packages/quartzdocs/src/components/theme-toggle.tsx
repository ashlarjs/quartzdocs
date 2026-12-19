import { useDocsLabels } from "../locale.ts";
import { applyTheme, isDark } from "../theme.ts";
import { AppearanceIcon } from "../ui/icons/index.tsx";

const iconLink =
  "grid size-8 place-items-center rounded-full text-foreground/85 outline-none transition-colors duration-instant hover:bg-foreground/[0.07] hover:text-foreground focus-key:bg-focus-highlight focus-key:text-foreground";

/** Switches between light and dark; the choice is remembered. */
export function ThemeToggle() {
  const labels = useDocsLabels();
  return (
    <button
      type="button"
      class={iconLink}
      aria-label={labels().toggleDarkMode}
      onClick={() => applyTheme(isDark() ? "light" : "dark")}
    >
      <AppearanceIcon class="size-4" />
    </button>
  );
}

export { iconLink };
