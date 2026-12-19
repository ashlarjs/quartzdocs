// Components every .mdx page renders with (wired by the quartzdocs() preset as
// ashlar's `mdx.components`): heading anchors, code blocks with a copy button,
// tables that scroll when narrow, links that keep the page's locale, and
// the components pages use without importing them: <Callout>, <Steps>/<Step>,
// <PmCommand>, <Required>. After AshlarUI's docs site (components/astro/*.astro).

import { slugify } from "ashlarjs/slug";
import { Dynamic, type JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import { useDocsLabels, useHref } from "./locale.ts";
import { CodeCopyButton, codeCopyButtonClass } from "./ui/components/code-block.tsx";
import { CommandGroup } from "./ui/components/command-copy.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/components/tooltip.tsx";
import { AlertTriangleIcon, AsteriskIcon, InfoIcon } from "./ui/icons/index.tsx";
import { cn } from "./ui/lib/utils.ts";

type Props = Record<string, unknown> & { children?: JSX.Element; id?: string; class?: string };

function heading(tag: "h2" | "h3" | "h4") {
  return (props: Props) => {
    const labels = useDocsLabels();
    return (
      // A string tag must go through Dynamic: <Tag> would compile to a component call.
      <Dynamic component={tag} {...props} class={cn("group/heading scroll-mt-20", props.class)}>
        {props.children}
        {props.id && (
          <a href={`#${props.id}`} class="heading-anchor" aria-label={labels().linkToSection}>
            #
          </a>
        )}
      </Dynamic>
    );
  };
}

/** Shiki's <pre> on AshlarUI's code surface (a headerless CodeBlock), with a round copy button in the corner. */
function Pre(props: Props) {
  let pre: HTMLPreElement | undefined;
  return (
    <figure
      data-slot="code-block"
      class="group/code not-typeset relative frame-2xl overflow-hidden bg-secondary/70 dark:bg-card"
    >
      <div class="absolute end-1.5 top-1.5 z-10 rounded-full bg-secondary/80 opacity-0 backdrop-blur-sm transition-opacity duration-quick group-focus-within/code:opacity-100 group-hover/code:opacity-100 pointer-coarse:opacity-100 dark:bg-card/80">
        <CodeCopyButton value={() => pre?.textContent ?? ""} class={codeCopyButtonClass} />
      </div>
      <pre
        ref={(el) => (pre = el)}
        {...props}
        class={cn(props.class, "overflow-x-auto px-4.5 py-4 pe-12")}
      >
        {props.children}
      </pre>
    </figure>
  );
}

export function Callout(props: ParentProps<{ title?: string; type?: "info" | "warning" }>) {
  return (
    <div
      data-slot="callout"
      class={cn(
        "flex gap-3 rounded-xl px-4 py-3.5 text-ui",
        // A raised neutral note, a step lighter than the page; never a sunken well (black in dark mode).
        props.type === "warning" ? "bg-warning-subtle" : "bg-secondary dark:bg-card/60",
      )}
    >
      {props.type === "warning" ? (
        <AlertTriangleIcon class="mt-0.5 size-4 shrink-0 text-warning-text" />
      ) : (
        <InfoIcon class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      )}
      <div class="flex min-w-0 flex-col gap-1 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded-sm [&_code]:bg-fill-hover [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.92em]">
        {props.title && <span class="font-medium">{props.title}</span>}
        <div class="text-muted-foreground [&_p]:m-0">{props.children}</div>
      </div>
    </div>
  );
}

/** Numbered steps; wrap <Step title="…"> children. The counter and rail are CSS. */
export function Steps(props: ParentProps) {
  return (
    <ol data-slot="steps" class="steps flex flex-col gap-10">
      {props.children}
    </ol>
  );
}

export function Step(props: ParentProps<{ title: string; id?: string }>) {
  const labels = useDocsLabels();
  const id = () => props.id ?? slugify(props.title);
  return (
    <li class="step relative flex flex-col gap-3 ps-10">
      <h3
        id={id()}
        class="group/heading flex scroll-mt-20 items-center gap-2 text-lg font-semibold tracking-tight"
      >
        {props.title}
        <a href={`#${id()}`} class="heading-anchor" aria-label={labels().linkToSection}>
          #
        </a>
      </h3>
      <div class="typeset flex flex-col gap-4 [&>*]:my-0">{props.children}</div>
    </li>
  );
}

const MANAGERS = ["pnpm", "npm", "yarn", "bun"] as const;
type Manager = (typeof MANAGERS)[number];

/** Rewrite a pnpm command for another package manager. */
function convert(cmd: string, pm: Manager): string {
  if (pm === "pnpm") return cmd;
  const dlx = { npm: "npx", yarn: "yarn dlx", bun: "bunx --bun" }[pm];
  const add = { npm: "npm install", yarn: "yarn add", bun: "bun add" }[pm];
  const create = { npm: "npm create", yarn: "yarn create", bun: "bun create" }[pm];
  return cmd
    .replace(/^pnpm dlx /, `${dlx} `)
    .replace(/^pnpm create /, `${create} `)
    .replace(/^pnpm add -D /, `${add} -D `)
    .replace(/^pnpm add /, `${add} `)
    .replace(/^pnpm install$/, `${pm} install`)
    .replace(/^pnpm /, pm === "npm" ? "npm run " : `${pm} `);
}

/** A shell command with pnpm / npm / yarn / bun tabs; the choice is shared across the site. */
export function PmCommand(props: { command: string }) {
  return (
    <CommandGroup
      data-slot="pm-command"
      class="not-typeset"
      storageKey="package-manager"
      items={MANAGERS.map((m) => ({ value: m, command: convert(props.command, m) }))}
    />
  );
}

/** Tables fit the column; past the narrowest they can be, they scroll instead of overflowing. */
function Table(props: Props) {
  return (
    <div class="typeset-scroll table-fit">
      <table {...props} />
    </div>
  );
}

/**
 * Marks a required prop in an API table: the asterisk a required Field label shows, with
 * the locale's "Required" on hover and focus, read out the same.
 */
export function Required() {
  const labels = useDocsLabels();
  return (
    <Tooltip>
      <TooltipTrigger
        as="span"
        tabindex="0"
        data-slot="required"
        class="ms-0.5 inline-flex size-4 items-center justify-center rounded-full align-middle text-destructive-text outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <AsteriskIcon class="size-3" aria-hidden="true" />
        <span class="sr-only">{labels().required}</span>
      </TooltipTrigger>
      <TooltipContent>{labels().required}</TooltipContent>
    </Tooltip>
  );
}

/** A Markdown link; site paths keep the locale of the page it is on (/ja/docs/x links to /ja/…). */
function Link(props: Props & { href?: string }) {
  const href = useHref();
  return <a {...props} href={props.href ? href(props.href) : undefined} />;
}

export const components = {
  a: Link,
  h2: heading("h2"),
  h3: heading("h3"),
  h4: heading("h4"),
  pre: Pre,
  table: Table,
  Callout,
  Steps,
  Step,
  PmCommand,
  Required,
};
