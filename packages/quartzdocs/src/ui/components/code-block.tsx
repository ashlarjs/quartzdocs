import { Tabs as KTabs } from "@kobalte/core/tabs";
import type { JSX } from "@solidjs/web";
import { For, Show, createContext, createEffect, createMemo, createSignal, omit, onCleanup, onSettled, untrack, useContext } from "solid-js";
import { animate } from "motion";
import { CheckIcon, CopyIcon, FileIcon, MaximizeIcon } from "../icons";
import { cn } from "../lib/utils";
import { DURATION, EASE_OUT, FADE_REDUCED, reducedMotion } from "../lib/motion";
import { ScrollArea } from "./scroll-area";
import { TabsList, TabsTab } from "./tabs";
import { WithTooltip } from "./tooltip";
import { useLabels } from "./locale-provider";

/*
 * Code surfaces. Pass `code` and `language` and the block highlights itself with shiki in the
 * browser (plain text until it loads), or pass `html` that was highlighted at build time. Dual-theme
 * output (light and dark colour custom properties on the spans) follows the `.dark` class; `.line`
 * spans get numbers, highlight and diff fills. CodeGroup puts several blocks behind tabs in one frame.
 */

/*
 * The code surfaces share one look with CommandGroup and PromptCopy: a tray holding one inset panel,
 * with pill tabs or a title and a round copy button on the tray.
 */
/** The tray, without a border; its corners are concentric with the panel inside. */
export const codeTrayClass =
  "frame-2xl frame-p-1.5 overflow-hidden bg-well text-ui text-foreground dark:bg-card";
/** The inset panel, without a border: a raised white card on the light tray, a darker flat well in dark mode. */
export const codePanelClass =
  "min-w-0 overflow-hidden rounded-inner bg-surface shadow-raised dark:bg-background/70 dark:shadow-none";
/** The round copy button on a tray. */
export const codeCopyButtonClass = "size-8 rounded-full shadow-[inset_0_0_0_1px_var(--border)] hover:bg-fill-active";
/** Standalone icon button matching CodeCopyButton's pill style (centered glyph + focus ring). */
export const codeActionButtonClass =
  "relative grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)] transition-colors duration-quick ease-out outline-none hover:bg-fill-active hover:text-foreground focus-key:focus-border";
/** Pill tabs on a tray: ghost Tabs, a little taller, so the chip sits concentric with the tray. */
export const codeTabClass = "h-8 px-3.5";

/** A copy of `el` laid over `root` where `el` is now, for an exit while the real one is gone. */
export function ghostOf(el: HTMLElement, root: HTMLElement) {
  const box = el.getBoundingClientRect();
  const frame = root.getBoundingClientRect();
  const ghost = el.cloneNode(true) as HTMLElement;
  // Inherited type would be lost on the tray: carry it over.
  const style = getComputedStyle(el);
  ghost.style.font = style.font;
  ghost.style.color = style.color;
  ghost.style.whiteSpace = style.whiteSpace;
  ghost.removeAttribute("data-slot");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "absolute",
    left: `${box.left - frame.left}px`,
    top: `${box.top - frame.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    margin: "0",
    pointerEvents: "none",
  });
  return ghost;
}

type PanelSnapshot = { old: HTMLElement; ghost?: HTMLElement };

function capturePanel(root: HTMLElement | undefined, selector: string): PanelSnapshot | null {
  const old = root?.querySelector<HTMLElement>(selector);
  if (!old || !root) return null;
  return { old, ghost: reducedMotion() ? undefined : ghostOf(old, root) };
}

function applyPanelSwap(root: HTMLElement | undefined, selector: string, snapshot: PanelSnapshot) {
  if (!root) return;
  for (const g of root.querySelectorAll<HTMLElement>("[data-swap-ghost]")) g.remove();
  const el = root.querySelector<HTMLElement>(selector);
  if (!el || el === snapshot.old) return;
  if (reducedMotion()) {
    animate(el, { opacity: [0, 1] }, FADE_REDUCED);
    return;
  }
  if (snapshot.ghost) {
    snapshot.ghost.setAttribute("data-swap-ghost", "");
    root.append(snapshot.ghost);
    animate(snapshot.ghost, { opacity: [1, 0], filter: ["blur(0px)", "blur(2px)"] }, { duration: DURATION.quick, ease: EASE_OUT }).finished.then(() => snapshot.ghost!.remove());
  }
  animate(el, { opacity: [0, 1], filter: ["blur(2px)", "blur(0px)"] }, { duration: DURATION.standard, ease: EASE_OUT });
}

/**
 * Cross-fades a tab switch inside `root`: call it just before the selection changes. The content
 * matching `selector` (the selected panel's) fades out where it is while the new one fades in in
 * its place, both with a short blur, so the switch never blinks through an empty panel.
 */
export function swapPanel(root: HTMLElement | undefined, selector: string) {
  const snapshot = capturePanel(root, selector);
  if (!snapshot) return;
  queueMicrotask(() => applyPanelSwap(root, selector, snapshot));
}

/** Copies text and reports `copied` for a moment afterwards. */
export function useCopy(timeout = 1600) {
  const [copied, setCopied] = createSignal(false);
  let timer: number | undefined;
  onCleanup(() => clearTimeout(timer));
  async function copy(text: string) {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      return false;
    }
    setCopied(true);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => setCopied(false), timeout);
    return true;
  }
  return { copied, copy };
}

/**
 * Swaps one glyph for another with a short blur; a plain fade under reduced motion.
 * Returns the ref; call it while rendering, since a ref callback cannot create effects.
 */
function swapIn() {
  let el: HTMLElement | undefined;
  onSettled(() => {
    if (!el) return;
    const a = reducedMotion()
      ? animate(el, { opacity: [0, 1] }, FADE_REDUCED)
      : animate(el, { opacity: [0, 1], scale: [0.25, 1], filter: ["blur(4px)", "blur(0px)"] }, { duration: DURATION.quick, ease: EASE_OUT });
    return () => a.stop();
  });
  return (node: HTMLElement) => {
    el = node;
  };
}

export type CodeCopyButtonProps = {
  value: string | (() => string);
  class?: string;
  /** Accessible name. Default the locale's "Copy code". */
  label?: string;
  onCopy?: (text: string) => void;
};

/** Small icon button that swaps to a check after copying, and announces it. */
export function CodeCopyButton(props: CodeCopyButtonProps) {
  const labels = useLabels("codeBlock");
  const { copied, copy } = useCopy();
  let first = true;
  return (
    <WithTooltip
      tip={copied() ? labels().copied : (props.label ?? labels().copy)}
      type="button"
      data-slot="code-copy-button"
      data-copied={copied() ? "" : undefined}
      aria-label={copied() ? labels().copied : (props.label ?? labels().copy)}
      onClick={async (e) => {
        e.stopPropagation();
        const text = typeof props.value === "function" ? props.value() : props.value;
        if (await copy(text)) props.onCopy?.(text);
      }}
      class={cn(
        "relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-muted-foreground transition-colors duration-quick ease-out outline-none after:absolute after:-inset-1 hover:bg-accent hover:text-foreground focus-key:focus-border data-copied:text-foreground pointer-coarse:after:-inset-2",
        props.class,
      )}
    >
      {/* Keyed on a truthy string so the icon remounts (and animates) on every change, false included. */}
      <Show when={copied() ? "copied" : "idle"} keyed>
        {(state) => {
          const skip = first;
          first = false;
          return (
            <span ref={skip ? undefined : swapIn()} class="grid place-items-center">
              {state === "copied" ? <CheckIcon class="size-3.5" /> : <CopyIcon class="size-3.5" />}
            </span>
          );
        }}
      </Show>
      <span class="sr-only" aria-live="polite">
        {copied() ? labels().copied : ""}
      </span>
    </WithTooltip>
  );
}

/** Text of the code inside `el` (line numbers are CSS, so they never end up in the copy). */
function codeText(el: Element | null | undefined) {
  const code = el?.querySelector("pre") ?? el;
  return (code?.textContent ?? "").replace(/\n$/, "");
}

/** Styles for the highlighted <pre>: lines, numbers, marks and the two token colour sets. */
const contentClass = cn(
  "font-mono text-ui leading-[1.65] text-foreground",
  "[&_pre]:m-0 [&_pre]:w-max [&_pre]:min-w-full [&_pre]:bg-transparent! [&_pre]:py-3 [&_pre]:font-[inherit] [&_pre]:[tab-size:2]",
  "[&_pre:not(:has(.line))]:px-4 [&_code]:block [&_code]:font-[inherit]",
  "[&_.line]:inline-block [&_.line]:min-h-[1lh] [&_.line]:min-w-full [&_.line]:px-4",
  // Skip layout, style and paint for offscreen lines; data-line keeps line numbers exact without CSS counters.
  "[&_.line[data-line]]:[content-visibility:auto] [&_.line[data-line]]:[contain-intrinsic-block-size:auto_1lh]",
  // Token colours: light by default, dark under .dark.
  "[&_.shiki]:text-(--shiki-light) [&_.shiki_span]:text-(--shiki-light)",
  "dark:[&_.shiki]:text-(--shiki-dark)! dark:[&_.shiki_span]:text-(--shiki-dark)!",
  // Marked lines and words: neutral fills with a hairline edge.
  "[&_.line.highlighted]:bg-foreground/6 [&_.line.highlighted]:shadow-[inset_2px_0_0_var(--border-strong)]",
  "[&_.line.diff.add]:bg-success/10 [&_.line.diff.add]:shadow-[inset_2px_0_0_var(--success)]",
  "[&_.line.diff.remove]:bg-destructive/10 [&_.line.diff.remove]:shadow-[inset_2px_0_0_var(--destructive)]",
  "[&_.has-focused_.line:not(.focused)]:opacity-50",
  "[&_.highlighted-word]:rounded-2xs [&_.highlighted-word]:bg-foreground/8",
  // Line numbers (pseudo-element, so copying skips them; data-line avoids CSS counter work on offscreen lines).
  "data-line-numbers:[&_code]:[counter-reset:line] data-line-numbers:[&_pre:not(:has(code))]:[counter-reset:line]",
  "data-line-numbers:[&_.line]:before:mr-4 data-line-numbers:[&_.line]:before:inline-block data-line-numbers:[&_.line]:before:w-(--code-gutter) data-line-numbers:[&_.line]:before:text-right data-line-numbers:[&_.line]:before:text-fg-tertiary data-line-numbers:[&_.line]:before:tabular-nums data-line-numbers:[&_.line]:before:select-none",
  "data-line-numbers:[&_.line[data-line]]:before:content-[attr(data-line)]",
  "data-line-numbers:[&_.line:not([data-line])]:before:content-[counter(line)] data-line-numbers:[&_.line:not([data-line])]:before:[counter-increment:line]",
  "data-line-numbers:[&_.line.highlighted]:before:text-foreground",
  // Wrap long lines instead of scrolling.
  "data-wrap:[&_pre]:w-auto data-wrap:[&_pre]:whitespace-pre-wrap data-wrap:[&_pre]:break-words",
);

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Plain `.line` spans, shown until shiki has loaded (and when highlighting fails). */
function plainLines(code: string, highlight: Set<number>): string[] {
  return code
    .replace(/\n$/, "")
    .split("\n")
    .map((l, i) => `<span class="line${highlight.has(i + 1) ? " highlighted" : ""}" data-line="${i + 1}">${escapeHtml(l)}</span>`);
}

function wrapPre(lines: string[], topPad = 0, bottomPad = 0): string {
  const style = topPad > 0 || bottomPad > 0 ? ` style="padding-top:${topPad}px;padding-bottom:${bottomPad}px"` : "";
  return `<pre class="shiki" tabindex="-1"><code${style}>${lines.join("\n")}</code></pre>`;
}

const LANG_ALIASES: Record<string, string> = {
  ts: "typescript",
  js: "javascript",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  md: "markdown",
  yml: "yaml",
  py: "python",
  rs: "rust",
};

const LANG_LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  bash: () => import("shiki/langs/bash.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
};

type ShikiHighlighter = Awaited<ReturnType<typeof import("shiki/core")["createHighlighterCore"]>>;

let highlighterPromise: Promise<ShikiHighlighter> | undefined;
const loadedLangs = new Map<string, Promise<void>>();

/** Singleton shiki core highlighter using the JS regex engine (no WASM) and only the two used themes. */
function getHighlighter(): Promise<ShikiHighlighter> {
  if (!highlighterPromise) {
    highlighterPromise = Promise.all([
      import("shiki/core"),
      import("shiki/engine/javascript"),
      import("shiki/themes/github-light.mjs"),
      import("shiki/themes/github-dark.mjs"),
    ]).then(([{ createHighlighterCore }, { createJavaScriptRegexEngine }, light, dark]) =>
      createHighlighterCore({
        themes: [light.default, dark.default],
        langs: [],
        engine: createJavaScriptRegexEngine(),
      }),
    );
    highlighterPromise.catch(() => {
      highlighterPromise = undefined;
    });
  }
  return highlighterPromise;
}

async function ensureLang(hl: ShikiHighlighter, rawLang: string): Promise<string> {
  const canonical = LANG_ALIASES[rawLang] ?? rawLang;
  const loader = LANG_LOADERS[canonical];
  if (!loader) return "text";
  let pending = loadedLangs.get(canonical);
  if (!pending) {
    pending = loader().then((mod) => hl.loadLanguage(mod.default as never));
    loadedLangs.set(canonical, pending);
    pending.catch(() => loadedLangs.delete(canonical));
  }
  await pending;
  return canonical;
}

/** Highlights with shiki into per-line HTML strings, loaded lazily on first use. */
async function highlightToLines(code: string, lang: string, lines: Set<number>): Promise<string[]> {
  const hl = await getHighlighter();
  const resolved = await ensureLang(hl, lang);
  const html = hl.codeToHtml(code.replace(/\n$/, ""), {
    lang: resolved,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
    transformers: [
      {
        pre(node) {
          delete node.properties.tabindex;
        },
        line(node, line) {
          node.properties["data-line"] = String(line);
          if (lines.has(line)) this.addClassToHast(node, "highlighted");
        },
      },
    ],
  });
  const start = html.indexOf("<code>");
  const end = html.lastIndexOf("</code>");
  return start !== -1 && end !== -1 ? html.slice(start + 6, end).split("\n") : plainLines(code, lines);
}

const VIRTUAL_THRESHOLD = 120;
const VIRTUAL_OVERSCAN = 20;
const DEFAULT_LINE_HEIGHT = 23.1;

const CodeGroupContext = createContext<{ register: (tab: GroupTab) => void; unregister: (value: string) => void } | null>(null);
type GroupTab = { value: string; label: JSX.Element; icon?: JSX.Element };

export type CodeBlockProps = Omit<JSX.HTMLAttributes<HTMLElement>, "title" | "children"> & {
  /** The code. Highlighted with shiki in the browser for `language`; copied exactly as given. */
  code?: string;
  /** Language for highlighting (`tsx`, `bash`, `json` …), also named in the title bar. */
  language?: string;
  /** Hide the title bar while keeping syntax highlighting, e.g. under a separate toolbar. */
  showHeader?: boolean;
  /** Title bar text, usually a file name. Also the tab label inside a CodeGroup. */
  title?: JSX.Element;
  /** Title bar icon; `false` hides it. Default: a file icon when `title` looks like a file name. */
  icon?: JSX.Element | false;
  /** Pre-highlighted markup (a whole `<pre>`) from build time. Rendered as is: pass trusted output only. */
  html?: string;
  /** Number the lines. */
  lineNumbers?: boolean;
  /** Lines to mark, counted from 1. */
  highlightLines?: number[];
  /** Wrap long lines instead of scrolling horizontally. */
  wrap?: boolean;
  /** Show the copy button. Default true. */
  copyable?: boolean;
  /** Called after the code was copied, e.g. to show a toast. */
  onCopy?: (code: string) => void;
  /** Max height of the code area before it scrolls (px or any CSS length). */
  maxHeight?: number | string;
  /** Allow opening this block in Glance (delegates to `onGlance` or the active `GlanceProvider`). */
  glance?: boolean;
  /** Accessible label for the Glance trigger button. */
  glanceLabel?: string;
  /** Custom handler when Glance is triggered (defaults to the registered `GlanceProvider` handler). */
  onGlance?: (req: CodeBlockGlanceRequest) => void;
};

function titleIcon(title: JSX.Element, icon: JSX.Element | false | undefined) {
  if (icon === false) return null;
  if (icon) return icon;
  return typeof title === "string" && /\.[\w-]+$/.test(title) ? <FileIcon /> : null;
}

/** Cache of highlighted line HTML arrays keyed by language + highlighted lines + code. */
const highlightCache = new Map<string, string[]>();

/** The scrolling code area shared by CodeBlock and CodeGroup. */
function CodeBlockContent(props: Pick<CodeBlockProps, "code" | "language" | "html" | "lineNumbers" | "highlightLines" | "wrap" | "maxHeight"> & { class?: string; ref?: (el: HTMLDivElement) => void }) {
  const lines = createMemo(() => new Set(props.highlightLines ?? []));
  const key = createMemo(() => `${props.language ?? ""}\0${(props.highlightLines ?? []).join(",")}\0${props.code ?? ""}`);
  const fallbackLines = createMemo(() =>
    props.html !== undefined ? null : (highlightCache.get(key()) ?? plainLines(props.code ?? "", lines())),
  );
  const [highlighted, setHighlighted] = createSignal<{ key: string; lines: string[] } | null>(null, { ownedWrite: true });
  const renderedLines = createMemo(() => {
    if (props.html !== undefined) return null;
    const h = highlighted();
    return h && h.key === key() ? h.lines : fallbackLines()!;
  });

  const virtualized = () =>
    props.html === undefined &&
    !props.wrap &&
    props.maxHeight !== undefined &&
    (renderedLines()?.length ?? 0) > VIRTUAL_THRESHOLD;

  const [lineHeight, setLineHeight] = createSignal(DEFAULT_LINE_HEIGHT);
  const [range, setRange] = createSignal<{ start: number; end: number }>({ start: 0, end: 60 });
  let viewport: HTMLDivElement | undefined;
  let contentEl: HTMLDivElement | undefined;

  function syncRange(force = false) {
    const all = renderedLines();
    if (!virtualized() || !all || !viewport) return;
    const lh = lineHeight();
    const total = all.length;
    const top = viewport.scrollTop;
    const viewH = viewport.clientHeight || 384;
    const first = Math.max(0, Math.floor(top / lh) - VIRTUAL_OVERSCAN);
    const last = Math.min(total, Math.ceil((top + viewH) / lh) + VIRTUAL_OVERSCAN);
    const cur = range();
    // Only re-slice when the viewport approaches the overscan edge.
    if (force || first < cur.start + 6 || last > cur.end - 6 || Math.abs(first - cur.start) >= VIRTUAL_OVERSCAN) {
      setRange({ start: first, end: last });
    }
  }

  onSettled(() => {
    const sample = contentEl?.querySelector<HTMLElement>(".line");
    if (sample) {
      const h = sample.getBoundingClientRect().height;
      if (h > 8) setLineHeight(h);
    }
    syncRange(true);
  });

  createEffect(
    () => props.code,
    () => {
      setRange({ start: 0, end: 60 });
      // A one-off re-slice for the new code; the reads are deliberate snapshots.
      if (viewport) untrack(() => syncRange(true));
    },
  );

  const html = createMemo(() => {
    if (props.html !== undefined) return props.html;
    const all = renderedLines()!;
    if (!virtualized()) return wrapPre(all);
    const total = all.length;
    const lh = lineHeight();
    const { start, end } = range();
    const s = Math.min(start, total);
    const e = Math.min(Math.max(end, s), total);
    return wrapPre(all.slice(s, e), Math.round(s * lh), Math.round((total - e) * lh));
  });

  const gutter = () => Math.max(2, String(renderedLines()?.length ?? (props.code ?? "").replace(/\n$/, "").split("\n").length).length);

  createEffect(
    () => [props.html, props.code, props.language, key(), lines()] as const,
    ([pre, code, lang, currentKey, set]) => {
      if (pre !== undefined || !lang || code === undefined || highlightCache.has(currentKey)) return;
      let live = true;
      highlightToLines(code, lang, set).then(
        (out) => {
          highlightCache.set(currentKey, out);
          if (live) setHighlighted({ key: currentKey, lines: out });
        },
        () => {},
      );
      return () => {
        live = false;
      };
    },
  );

  return (
    <ScrollArea
      orientation={props.wrap ? "vertical" : "both"}
      maxHeight={props.maxHeight}
      viewportRef={(el) => (viewport = el)}
      onScroll={() => virtualized() && syncRange()}
      class={cn("rounded-[inherit]", props.class)}
    >
      <div
        ref={(el) => {
          contentEl = el;
          props.ref?.(el);
        }}
        dir="ltr"
        data-slot="code-block-content"
        data-line-numbers={props.lineNumbers ? "" : undefined}
        data-wrap={props.wrap ? "" : undefined}
        style={{ "--code-gutter": `${gutter()}ch` }}
        class={contentClass}
        innerHTML={html()}
      />
    </ScrollArea>
  );
}

export type CodeBlockGlanceRequest = {
  code: string;
  language?: string;
  title?: string;
  lineNumbers?: boolean;
  originEl?: () => HTMLElement | undefined;
};

type CodeBlockGlanceHandler = (req: CodeBlockGlanceRequest) => void;

const glanceHandlers: CodeBlockGlanceHandler[] = [];

/** Register a Glance host (e.g. `<GlanceProvider>`). Returns an unregister callback so nested providers never clobber outer ones. */
export function registerCodeBlockGlanceHandler(handler: CodeBlockGlanceHandler): () => void {
  glanceHandlers.push(handler);
  return () => {
    const idx = glanceHandlers.lastIndexOf(handler);
    if (idx !== -1) glanceHandlers.splice(idx, 1);
  };
}

/** Open code in the active Glance host, returning true if handled. */
export function openCodeBlockGlance(req: CodeBlockGlanceRequest): boolean {
  const handler = glanceHandlers[glanceHandlers.length - 1];
  if (!handler) return false;
  handler(req);
  return true;
}

/**
 * Frame for code: optional title bar with file icon, language label and copy button; without a
 * title or language the copy button floats on hover.
 */
export function CodeBlock(props: CodeBlockProps) {
  const labels = useLabels("codeBlock");
  const rest = omit(props, "class", "code", "language", "showHeader", "title", "icon", "html", "lineNumbers", "highlightLines", "wrap", "copyable", "onCopy", "maxHeight", "glance", "glanceLabel", "onGlance");
  const group = useContext(CodeGroupContext);
  let figureEl: HTMLElement | undefined;
  let content: HTMLDivElement | undefined;
  const header = () => props.showHeader !== false && (props.title !== undefined || props.language !== undefined);
  const copyValue = () => props.code?.replace(/\n$/, "") ?? codeText(content);

  function openGlance() {
    const req: CodeBlockGlanceRequest = {
      code: copyValue(),
      language: props.language,
      title: typeof props.title === "string" ? props.title : props.language,
      lineNumbers: props.lineNumbers ?? true,
      originEl: () => figureEl,
    };
    if (props.onGlance) props.onGlance(req);
    else openCodeBlockGlance(req);
  }

  const glanceButton = () => (
    <button
      type="button"
      data-slot="code-glance-trigger"
      aria-label={props.glanceLabel ?? labels().openInGlance}
      onClick={openGlance}
      class={codeActionButtonClass}
    >
      <MaximizeIcon class="size-3.5" />
    </button>
  );

  const body = (cls: string) => (
    <CodeBlockContent
      ref={(el) => (content = el)}
      code={props.code}
      language={props.language}
      html={props.html}
      lineNumbers={props.lineNumbers}
      highlightLines={props.highlightLines}
      wrap={props.wrap}
      maxHeight={props.maxHeight}
      class={cls}
    />
  );

  // Inside a CodeGroup the group owns the frame, tabs and copy button.
  if (group) {
    const value = typeof props.title === "string" ? props.title : (props.language ?? labels().code);
    group.register({ value, label: props.title ?? props.language ?? labels().code, icon: titleIcon(props.title, props.icon) ?? undefined });
    onCleanup(() => group.unregister(value));
    return (
      <KTabs.Content value={value} class="outline-none focus-key:focus-border">
        {body("rounded-inner")}
      </KTabs.Content>
    );
  }

  return (
    <Show
      when={header()}
      fallback={
        <figure
          ref={(el) => (figureEl = el)}
          data-slot="code-block"
          class={cn(
            "group/code relative m-0 frame-2xl frame-inset-1.5 overflow-hidden bg-well text-ui text-foreground dark:bg-card",
            (props.copyable !== false || props.glance) && "pointer-coarse:[&>[data-slot=scroll-area]]:me-12",
            props.class,
          )}
          {...rest}
        >
          <Show when={props.copyable !== false || props.glance}>
            <div class="absolute end-1.5 top-1.5 z-10 flex items-center gap-0.5 rounded-full bg-secondary/80 opacity-0 backdrop-blur-sm transition-opacity duration-quick group-focus-within/code:opacity-100 group-hover/code:opacity-100 pointer-coarse:opacity-100 dark:bg-card/80">
              <Show when={props.glance}>{glanceButton()}</Show>
              <Show when={props.copyable !== false}>
                <CodeCopyButton class={codeCopyButtonClass} value={copyValue} onCopy={props.onCopy} />
              </Show>
            </div>
          </Show>
          {body(cn("rounded-[inherit]", props.maxHeight === "100%" && "h-full"))}
        </figure>
      }
    >
      <figure
        ref={(el) => (figureEl = el)}
        data-slot="code-block"
        class={cn("group/code relative m-0 flex flex-col gap-1.5", codeTrayClass, props.class)}
        {...rest}
      >
        <figcaption data-slot="code-block-header" class="flex min-h-8 items-center justify-between gap-2 ps-3">
          <span
            dir="auto"
            title={typeof props.title === "string" ? props.title : undefined}
            class="inline-flex min-w-0 items-center gap-1.5 font-mono text-ui-sm font-medium text-foreground [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
          >
            {titleIcon(props.title, props.icon)}
            <span class="truncate">{props.title ?? props.language}</span>
          </span>
          <div class="flex shrink-0 items-center gap-1.5">
            <Show when={props.language !== undefined && props.title !== undefined}>
              <span class="font-mono text-ui-2xs text-muted-foreground">{props.language}</span>
            </Show>
            <Show when={props.glance}>{glanceButton()}</Show>
            <Show when={props.copyable !== false}>
              <CodeCopyButton class={codeCopyButtonClass} value={copyValue} onCopy={props.onCopy} />
            </Show>
          </div>
        </figcaption>
        <div class={codePanelClass}>{body("rounded-inner")}</div>
      </figure>
    </Show>
  );
}

/** Same-tab broadcast so every CodeGroup with one storageKey switches together. */
export const CODE_GROUP_EVENT = "code-group-change";
export type CodeGroupChangeDetail = { storageKey: string; value: string };

export type CodeGroupProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "onChange"> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Remember the picked tab in localStorage under this key and keep groups with the same key in sync. */
  storageKey?: string;
  /** Show the copy button. Default true. */
  copyable?: boolean;
};

/** Several CodeBlocks behind tabs in one frame; each block's `title` labels its tab and is its value. */
export function CodeGroup(props: CodeGroupProps) {
  const rest = omit(props, "class", "value", "defaultValue", "onValueChange", "storageKey", "copyable", "children");
  // Each CodeBlock registers its tab while it renders, inside its own component scope.
  const [tabs, setTabs] = createSignal<GroupTab[]>([], { ownedWrite: true });
  const [internal, setInternal] = createSignal<string | undefined>(props.defaultValue);
  const current = () => {
    const values = tabs().map((t) => t.value);
    const v = props.value ?? internal();
    return v && values.includes(v) ? v : values[0];
  };
  let root!: HTMLDivElement;
  let pendingSwap: PanelSnapshot | null = null;
  const PANEL_SELECTOR = '[role="tabpanel"]:not([hidden]) [data-slot="code-block-content"]';

  const ctx = {
    register: (tab: GroupTab) => setTabs((list) => (list.some((t) => t.value === tab.value) ? list : [...list, tab])),
    unregister: (value: string) => setTabs((list) => list.filter((t) => t.value !== value)),
  };

  function select(next: string) {
    if (next !== current()) pendingSwap = capturePanel(root, PANEL_SELECTOR);
    setInternal(next);
    props.onValueChange?.(next);
    const key = props.storageKey;
    if (!key) return;
    try {
      localStorage.setItem(key, next);
    } catch {
      // Storage can be unavailable (private mode, sandboxed iframes).
    }
    window.dispatchEvent(new CustomEvent<CodeGroupChangeDetail>(CODE_GROUP_EVENT, { detail: { storageKey: key, value: next } }));
  }

  createEffect(
    () => current(),
    () => {
      const snapshot = pendingSwap;
      pendingSwap = null;
      if (snapshot) applyPanelSwap(root, PANEL_SELECTOR, snapshot);
    },
  );

  onSettled(() => {
    const key = props.storageKey;
    if (!key) return;
    try {
      const stored = localStorage.getItem(key);
      if (stored) setInternal(stored);
    } catch {
      // Storage can be unavailable.
    }
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<CodeGroupChangeDetail>).detail;
      if (detail?.storageKey === key) setInternal(detail.value);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === key && e.newValue) setInternal(e.newValue);
    };
    window.addEventListener(CODE_GROUP_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CODE_GROUP_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  });

  return (
    <div
      ref={root}
      data-slot="code-group"
      class={cn("group/code relative", codeTrayClass, props.class)}
      {...rest}
    >
      <KTabs value={current()} onChange={select} class="flex flex-col gap-1.5">
        <div data-slot="code-group-header" class="flex items-center justify-between gap-2">
          <TabsList variant="ghost" size="sm" class="min-w-0 shrink">
            <For each={tabs()}>
              {(t) => (
                <TabsTab value={t.value} class={cn(codeTabClass, "font-mono font-normal")}>
                  {t.icon}
                  {t.label}
                </TabsTab>
              )}
            </For>
          </TabsList>
          <Show when={props.copyable !== false}>
            <CodeCopyButton class={codeCopyButtonClass} value={() => codeText(root.querySelector('[role="tabpanel"] [data-slot="code-block-content"]'))} />
          </Show>
        </div>
        <div class={codePanelClass}>
          <CodeGroupContext value={ctx}>{props.children}</CodeGroupContext>
        </div>
      </KTabs>
    </div>
  );
}
