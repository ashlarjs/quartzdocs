// "Copy page" split button: copies the page's Markdown twin (`<page>.md`); the menu
// opens it, or hands the page to an assistant. Ported from AshlarUI's docs site
// (components/site/copy-page.tsx).

import { createSignal, Show } from "solid-js";
import { Button } from "../ui/components/button.tsx";
import { Menu, MenuContent, MenuLinkItem, MenuTrigger } from "../ui/components/menu.tsx";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  FileTextIcon,
  SparklesIcon,
} from "../ui/icons/index.tsx";

export function CopyPage(props: { markdownUrl: string; pageUrl: string }) {
  const [done, setDone] = createSignal(false);

  async function copy() {
    try {
      const md = await fetch(props.markdownUrl).then((r) => r.text());
      await navigator.clipboard.writeText(md);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {
      // Network or clipboard blocked: nothing to show.
    }
  }
  const prompt = () => encodeURIComponent(`Read ${props.pageUrl} so I can ask questions about it.`);

  return (
    <div class="inline-flex shrink-0 rounded-control-md text-muted-foreground">
      <Button size="sm" variant="ghost" onClick={copy} class="font-medium">
        <Show when={done()} fallback={<CopyIcon data-icon="inline-start" />}>
          <CheckIcon data-icon="inline-start" />
        </Show>
        {done() ? "Copied" : "Copy page"}
      </Button>
      <Menu align="end">
        <MenuTrigger as={Button} size="icon-sm" variant="ghost" aria-label="More page actions">
          <ChevronDownIcon />
        </MenuTrigger>
        <MenuContent class="w-56">
          <MenuLinkItem href={props.markdownUrl} target="_blank" rel="noreferrer">
            <FileTextIcon />
            View as Markdown
          </MenuLinkItem>
          <MenuLinkItem
            href={`https://chatgpt.com/?q=${prompt()}`}
            target="_blank"
            rel="noreferrer"
          >
            <SparklesIcon />
            Open in ChatGPT
          </MenuLinkItem>
          <MenuLinkItem
            href={`https://claude.ai/new?q=${prompt()}`}
            target="_blank"
            rel="noreferrer"
          >
            <SparklesIcon />
            Open in Claude
          </MenuLinkItem>
        </MenuContent>
      </Menu>
    </div>
  );
}
