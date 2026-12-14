import { config } from "../site.ts";
import { paletteScript, themeScript } from "../theme.ts";
import { commandGroupScript } from "../ui/components/command-copy.tsx";

/**
 * Put in the Document's <head>: sets light or dark, the palette, and the reader's package manager on
 * install commands (PmCommand) before the first paint.
 */
export function ThemeScript() {
  return (
    <>
      <script innerHTML={themeScript} />
      <script innerHTML={paletteScript(config.palette)} />
      <script innerHTML={commandGroupScript("package-manager")} />
    </>
  );
}
