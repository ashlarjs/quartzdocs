import { config } from "../site.ts";
import { paletteScript, themeScript } from "../theme.ts";

/** Put in the Document's <head>: sets light or dark, and the palette, before the first paint. */
export function ThemeScript() {
  return (
    <>
      <script innerHTML={themeScript} />
      <script innerHTML={paletteScript(config.palette)} />
    </>
  );
}
