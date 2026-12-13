import type { JSX } from "@solidjs/web";
import { createContext, createMemo, useContext } from "solid-js";

/*
 * Built-in strings for every component label (aria-labels, "Page 2 of 9", "Show hidden breadcrumbs").
 * English by default; `<LocaleProvider locale="zh-CN">` or `"ja"` switches the built-in set, and
 * `labels` overrides single keys. Providers nest and the inner one wins per key.
 *
 *   <LocaleProvider locale="ja" labels={{ breadcrumb: "現在地" }}>…</LocaleProvider>
 *
 * Components read it with `useLocale().labels.pagination`, inside JSX or a memo so a locale change
 * updates them. Add keys here when a component needs a new string.
 */

export type LocaleLabels = {
  accountMenu: (name: string) => string
  workspaceSwitch: (name: string) => string
  createWorkspace: string
  profileSetup: string
  nextStep: (step: string) => string
  workspaces: string
  hasChanges: string
  closeTab: string
  sections: string
  openNavigation: string
  sidebar: string
  navigation: string
  close: string
  previousPage: string
  nextPage: string
  pagination: string
  page: (page: number) => string
  pageOf: (page: number, count: number) => string
  rowsPerPage: string
  breadcrumb: string
  showHiddenBreadcrumbs: string
  loading: string
  newActivity: string
  files: string
  searchPlaceholder: string
  language: string
  languageCurrent: (label: string) => string
  version: string
  versionCurrent: (label: string) => string
  versionLatest: string
  versionBeta: string
  versionArchived: string
  onThisPage: string
  backToTop: string
  toggleSection: string
  toggleNamed: (label: string) => string
  collapseSidebar: string
  expandSidebar: string
  clearSearch: string
  more: string
  results: string
  noItems: (noun: string) => string
  itemRange: (from: string, to: string, total: string, noun: string) => string
};

const en: LocaleLabels = {
  accountMenu: (n) => `Account menu for ${n}`,
  workspaceSwitch: (n) => `Workspace: ${n}. Switch workspace`,
  createWorkspace: "Create workspace",
  profileSetup: "Profile setup",
  nextStep: (s) => `Next: ${s}`,
  workspaces: "Workspaces",
  hasChanges: "Has changes",
  closeTab: "Close tab",
  sections: "Sections",
  openNavigation: "Open navigation",
  sidebar: "Sidebar",
  navigation: "Navigation",
  close: "Close",
  previousPage: "Previous page",
  nextPage: "Next page",
  pagination: "Pagination",
  page: (n) => `Page ${n}`,
  pageOf: (n, count) => `Page ${n} of ${count}`,
  rowsPerPage: "Rows per page",
  breadcrumb: "Breadcrumb",
  showHiddenBreadcrumbs: "Show hidden breadcrumbs",
  loading: "Loading",
  newActivity: "New activity",
  files: "Files",
  searchPlaceholder: "Search",
  language: "Language",
  languageCurrent: (label) => `Language: ${label}`,
  version: "Version",
  versionCurrent: (label) => `Version: ${label}`,
  versionLatest: "Latest",
  versionBeta: "Beta",
  versionArchived: "Archived",
  onThisPage: "On this page",
  backToTop: "Back to top",
  toggleSection: "Toggle section",
  toggleNamed: (label) => `Toggle ${label}`,
  collapseSidebar: "Collapse sidebar",
  expandSidebar: "Expand sidebar",
  clearSearch: "Clear search",
  more: "More",
  results: "results",
  noItems: (n) => `No ${n}`,
  itemRange: (f, t, total, n) => `${f}–${t} of ${total} ${n}`,
};

const zhCN: LocaleLabels = {
  accountMenu: (n) => `${n}的账号菜单`,
  workspaceSwitch: (n) => `工作区：${n}。切换工作区`,
  createWorkspace: "创建工作区",
  profileSetup: "资料设置",
  nextStep: (s) => `下一步：${s}`,
  workspaces: "工作区",
  hasChanges: "有更改",
  closeTab: "关闭标签页",
  sections: "章节",
  openNavigation: "打开导航",
  sidebar: "侧边栏",
  navigation: "导航",
  close: "关闭",
  previousPage: "上一页",
  nextPage: "下一页",
  pagination: "分页",
  page: (n) => `第 ${n} 页`,
  pageOf: (n, count) => `第 ${n} / ${count} 页`,
  rowsPerPage: "每页行数",
  breadcrumb: "路径",
  showHiddenBreadcrumbs: "显示隐藏的路径",
  loading: "加载中",
  newActivity: "有新动态",
  files: "文件",
  searchPlaceholder: "搜索",
  language: "语言",
  languageCurrent: (label) => `语言：${label}`,
  version: "版本",
  versionCurrent: (label) => `版本：${label}`,
  versionLatest: "最新",
  versionBeta: "测试版",
  versionArchived: "已归档",
  onThisPage: "本页目录",
  backToTop: "回到顶部",
  toggleSection: "展开或收起分组",
  toggleNamed: (label) => `展开或收起“${label}”`,
  collapseSidebar: "收起侧边栏",
  expandSidebar: "展开侧边栏",
  clearSearch: "清除搜索",
  more: "多",
  results: "结果",
  noItems: (n) => `没有${n}`,
  itemRange: (f, t, total, n) => `${f}–${t}，共 ${total} 个${n}`,
};

const ja: LocaleLabels = {
  accountMenu: (n) => `${n} のアカウントメニュー`,
  workspaceSwitch: (n) => `ワークスペース：${n}。ワークスペースを切り替え`,
  createWorkspace: "ワークスペースを作成",
  profileSetup: "プロフィール設定",
  nextStep: (s) => `次へ：${s}`,
  workspaces: "ワークスペース",
  hasChanges: "変更あり",
  closeTab: "タブを閉じる",
  sections: "セクション",
  openNavigation: "ナビゲーションを開く",
  sidebar: "サイドバー",
  navigation: "ナビゲーション",
  close: "閉じる",
  previousPage: "前のページ",
  nextPage: "次のページ",
  pagination: "ページ送り",
  page: (n) => `${n} ページ`,
  pageOf: (n, count) => `${n} / ${count} ページ`,
  rowsPerPage: "1 ページの行数",
  breadcrumb: "パンくずリスト",
  showHiddenBreadcrumbs: "隠れた階層を表示",
  loading: "読み込み中",
  newActivity: "新しいアクティビティ",
  files: "ファイル",
  searchPlaceholder: "検索",
  language: "言語",
  languageCurrent: (label) => `言語：${label}`,
  version: "バージョン",
  versionCurrent: (label) => `バージョン：${label}`,
  versionLatest: "最新",
  versionBeta: "ベータ",
  versionArchived: "アーカイブ済み",
  onThisPage: "このページの内容",
  backToTop: "トップへ戻る",
  toggleSection: "セクションを開閉",
  toggleNamed: (label) => `「${label}」を開閉`,
  collapseSidebar: "サイドバーを閉じる",
  expandSidebar: "サイドバーを開く",
  clearSearch: "検索をクリア",
  more: "多",
  results: "件",
  noItems: (n) => `${n}はありません`,
  itemRange: (f, t, total, n) => `${total} 件の${n}中 ${f}–${t}`,
};

/** Built-in label sets by BCP 47 tag. */
export const localeLabels: Record<string, LocaleLabels> = { en, "zh-CN": zhCN, ja };

/** The built-in set for a tag: exact match first, then the language alone (`zh-Hans` → `zh-CN`, `ja-JP` → `ja`). */
function labelsFor(locale: string): LocaleLabels | undefined {
  if (localeLabels[locale]) return localeLabels[locale];
  const lang = locale.toLowerCase().split(/[-_]/)[0];
  const key = Object.keys(localeLabels).find((k) => k.toLowerCase().split("-")[0] === lang);
  return key ? localeLabels[key] : undefined;
}

export type LocaleContextValue = { readonly locale: string; readonly labels: LocaleLabels };

const LocaleContext = createContext<LocaleContextValue>({ locale: "en", labels: en });

export type LocaleProviderProps = {
  /** BCP 47 tag. Picks a built-in label set when one matches; otherwise the parent's (English at the root) stays. */
  locale?: string;
  /** Overrides on top of the locale's set. Anything left out keeps its built-in string. */
  labels?: Partial<LocaleLabels>;
  children?: JSX.Element;
};

/** Sets the language of every built-in label below it. */
export function LocaleProvider(props: LocaleProviderProps) {
  const parent = useContext(LocaleContext);
  const labels = createMemo<LocaleLabels>(() => {
    const base = (props.locale && labelsFor(props.locale)) || parent.labels;
    if (!props.labels) return base;
    const own = Object.fromEntries(Object.entries(props.labels).filter(([, v]) => v !== undefined));
    return { ...base, ...own } as LocaleLabels;
  });
  const value: LocaleContextValue = {
    get locale() {
      return props.locale ?? parent.locale;
    },
    get labels() {
      return labels();
    },
  };
  return <LocaleContext value={value}>{props.children}</LocaleContext>;
}

/** The current locale tag and its labels. Read the properties where they are used so they stay reactive. */
export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

/** Keys whose label is a plain string. */
export type LocaleTextKey = { [K in keyof LocaleLabels]: LocaleLabels[K] extends string ? K : never }[keyof LocaleLabels];

/** One built-in label as text. */
export function LocaleText(props: { label: LocaleTextKey }) {
  const locale = useLocale();
  return <>{locale.labels[props.label]}</>;
}
