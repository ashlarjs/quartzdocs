// Header GitHub link with the repository's star count. The count is read in the browser from
// GitHub's public API and kept in sessionStorage for an hour, so a visit costs one request.

import { createSignal, onSettled, Show } from "solid-js";
import { useDocsLabels } from "../locale.ts";
import { useFormatLocale } from "../ui/components/locale-provider.tsx";
import { GithubIcon } from "../ui/icons/index.tsx";

const TTL = 60 * 60 * 1000;

/** "owner/repo" from a github.com URL, or undefined for anything else. */
function repoOf(href: string) {
  const match = /^https?:\/\/github\.com\/([^/]+)\/([^/#?]+)/.exec(href);
  return match ? `${match[1]}/${match[2]!.replace(/\.git$/, "")}` : undefined;
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

async function readStars(repo: string): Promise<number | undefined> {
  const key = `quartzdocs:stars:${repo}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) ?? "null") as {
      n: number;
      at: number;
    } | null;
    if (cached && Date.now() - cached.at < TTL) return cached.n;
  } catch {}
  const res = await fetch(`https://api.github.com/repos/${repo}`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) return undefined;
  const n = (await res.json()).stargazers_count;
  if (typeof n !== "number") return undefined;
  try {
    sessionStorage.setItem(key, JSON.stringify({ n, at: Date.now() }));
  } catch {}
  return n;
}

export function GithubStars(props: { href: string; class?: string }) {
  // undefined while loading, null when there is no count to show (none yet, or the request failed).
  const labels = useDocsLabels();
  const locale = useFormatLocale();
  const [stars, setStars] = createSignal<number | null>();
  onSettled(() => {
    const repo = repoOf(props.href);
    if (!repo) return void setStars(null);
    void readStars(repo).then(
      (n) => setStars(n ? n : null),
      () => setStars(null),
    );
  });
  return (
    <a
      href={props.href}
      data-slot="github-stars"
      aria-label={
        typeof stars() === "number"
          ? labels().githubStars(stars()!.toLocaleString(locale()))
          : labels().starOnGitHub
      }
      class={[
        "group flex h-8 items-center rounded-lg group-data-scrolled/header:group-data-transparent/header:rounded-full text-ui font-medium text-foreground/85 outline-none transition-colors duration-instant hover:bg-foreground/[0.07] hover:text-foreground focus-key:focus-border",
        props.class,
      ]}
    >
      <span class="flex items-center gap-1.5 ps-2 pe-2">
        <GithubIcon class="size-4" />
        <span>{labels().star}</span>
      </span>
      <Show when={stars() !== null}>
        <span aria-hidden="true" class="h-3.5 w-px bg-foreground/15" />
        <span class="flex min-w-9 items-center justify-center gap-1 ps-2 pe-2.5 font-mono text-[11.5px] tabular-nums">
          <svg
            viewBox="0 0 16 16"
            class="size-3 fill-current opacity-70 transition-[color,opacity] group-hover:text-amber-500 group-hover:opacity-100"
          >
            <path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z" />
          </svg>
          <Show
            when={stars() != null}
            fallback={
              <span class="h-2 w-4 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
            }
          >
            <span>{compact.format(stars()!)}</span>
          </Show>
        </span>
      </Show>
    </a>
  );
}
