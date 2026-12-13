import {
  BoltIcon,
  BookIcon,
  BotIcon,
  BoxIcon,
  ChartIcon,
  CodeIcon,
  FileTextIcon,
  FolderIcon,
  GlobeIcon,
  GridIcon,
  NavigationIcon,
  PanelRightIcon,
  PlayIcon,
  PlugIcon,
  PuzzleIcon,
  ServerIcon,
  SettingsIcon,
  SlidersIcon,
  SparklesIcon,
  TableIcon,
  TerminalIcon,
  TypeIcon,
} from "../ui/icons/index.tsx";
import type { GroupIcon } from "../types.ts";

export const GROUP_ICONS: Record<GroupIcon, typeof BookIcon> = {
  book: BookIcon,
  box: BoxIcon,
  sliders: SlidersIcon,
  panel: PanelRightIcon,
  grid: GridIcon,
  navigation: NavigationIcon,
  type: TypeIcon,
  play: PlayIcon,
  sparkles: SparklesIcon,
  table: TableIcon,
  chart: ChartIcon,
  bot: BotIcon,
  folder: FolderIcon,
  file: FileTextIcon,
  code: CodeIcon,
  settings: SettingsIcon,
  globe: GlobeIcon,
  bolt: BoltIcon,
  server: ServerIcon,
  plug: PlugIcon,
  terminal: TerminalIcon,
  puzzle: PuzzleIcon,
};

/** The Quartzdocs mark: a cut crystal, two facets. */
export const QUARTZ_MARK =
  '<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16 3 6 12l10 17V3Z" fill="currentColor"/><path d="m16 3 10 9-10 17V3Z" fill="currentColor" opacity=".45"/></svg>';

export function Mark(props: { svg?: string | null; class?: string }) {
  return (
    <span
      aria-hidden="true"
      class={`grid shrink-0 place-items-center [&>svg]:size-full ${props.class ?? "size-6"}`}
      innerHTML={props.svg ?? QUARTZ_MARK}
    />
  );
}
