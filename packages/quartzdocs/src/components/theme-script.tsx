import { themeScript } from "../theme.ts";

/** Put in the Document's <head>: sets light or dark before the first paint. */
export function ThemeScript() {
  return <script innerHTML={themeScript} />;
}
