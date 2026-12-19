import { getReadingDirection, I18nProvider } from "@kobalte/core/i18n";
import * as i18n from "@solid-primitives/i18n";
import type { JSX } from "@solidjs/web";
import { createContext, createMemo, createSignal, onSettled, useContext, type Accessor } from "solid-js";
import { en, type UiMessages } from "./locales/en";

/*
 * One locale for every component: their built-in words, their dates and numbers, and Kobalte's
 * primitives underneath. Built on @solid-primitives/i18n, so a dictionary is a plain nested object
 * (strings, or functions for words with values in them) and `t` is its translator.
 *
 *   <LocaleProvider locale="ja" messages={ja}>…</LocaleProvider>   // ja: the export of ./locales/ja
 *
 * - `locale` (BCP 47) drives Intl formatting and reading direction. Without it, formatting uses
 *   en-US on the server and the first client render, then the browser's language.
 * - `messages` replaces any of the words; English fills the rest. Providers nest, and the inner
 *   one wins per key. In a browser-rendered app, pass an async memo to load a dictionary on
 *   demand: the subtree waits in `<Loading>`, and a later switch keeps the old words up while
 *   `isPending` is true. Under SSR import locales statically: Solid serializes async values for
 *   hydration, and the functions in a locale file can't be serialized.
 * - Each component's words live under its own key (`pagination`, `calendar`, …). Components
 *   that take a `labels` prop type it `Partial<UiMessages["<key>"]>` for one-off overrides;
 *   for any other component, wrap it in a provider with just the keys to change.
 *
 * Components read words with `useLabels("pagination", () => props.labels)` and the formatting
 * locale with `useFormatLocale(() => props.locale)`; both stay reactive.
 */

export { en, type UiMessages };

type Fn = (...args: never[]) => unknown;
/** Every key optional, at every level; functions are replaced whole. */
export type DeepPartial<T> = { [K in keyof T]?: T[K] extends Fn ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };
/** A full or partial dictionary, as the locale files and `messages` take it. */
export type UiMessagesInput = DeepPartial<UiMessages>;
/** The flat form `t` reads: `"pagination.next"` and every other dotted path. */
export type UiFlatMessages = i18n.Flatten<UiMessages>;
export type UiTranslator = i18n.Translator<UiFlatMessages>;

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** `over` on top of `base`, key by key; `undefined` keeps the base value. */
export function mergeMessages<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (!over) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    out[k] = isPlain(v) && isPlain(out[k]) ? mergeMessages(out[k], v) : v;
  }
  return out as T;
}

type I18nContextValue = {
  locale: Accessor<string | undefined>;
  messages: Accessor<UiMessages>;
  flat: Accessor<UiFlatMessages>;
};

const flatEn = i18n.flatten(en);
const I18nContext = createContext<I18nContextValue>({ locale: () => undefined, messages: () => en, flat: () => flatEn });

export type LocaleProviderProps = {
  /** BCP 47 tag for formatting and direction (`ja`, `zh-Hant`, `ar`). Inherits the parent's. */
  locale?: string;
  /** Words to use below this provider: a locale file, a partial override, or an async memo of one. */
  messages?: UiMessagesInput;
  children?: JSX.Element;
};

/** Sets the locale and words of every component below it. */
export function LocaleProvider(props: LocaleProviderProps) {
  const parent = useContext(I18nContext);
  const locale = () => props.locale ?? parent.locale();
  const messages = createMemo(() => mergeMessages(parent.messages(), props.messages));
  const flat = createMemo(() => i18n.flatten(messages()));
  return (
    <I18nContext value={{ locale, messages, flat }}>
      <I18nProvider locale={locale()}>{props.children}</I18nProvider>
    </I18nContext>
  );
}

export type I18n = {
  /** The tag set by the nearest provider, or `undefined` without one. */
  locale: Accessor<string | undefined>;
  /** `"rtl"` for Arabic, Hebrew, Persian and other right-to-left locales. */
  dir: Accessor<"ltr" | "rtl">;
  /** The merged dictionary. */
  messages: Accessor<UiMessages>;
  /** `t("pagination.pageOf", 2, 9)`: a word by its dotted path, called with its values. */
  t: UiTranslator;
};

/** The current locale, direction, dictionary and translator. Read them where they render. */
export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  return {
    locale: ctx.locale,
    dir: () => {
      const l = ctx.locale();
      return l && getReadingDirection(l) === "rtl" ? "rtl" : "ltr";
    },
    messages: ctx.messages,
    t: i18n.translator(ctx.flat, i18n.resolveTemplate),
  };
}

/**
 * One component's words: the provider's, with the instance's `labels` on top.
 *
 *   const labels = useLabels("calendar", () => props.labels);
 *   <button aria-label={labels().nextMonth}>…
 */
export function useLabels<K extends keyof UiMessages>(
  key: K,
  own?: () => Partial<UiMessages[K]> | undefined,
): Accessor<UiMessages[K]> {
  const ctx = useContext(I18nContext);
  return createMemo(() => {
    const base = ctx.messages()[key];
    const o = own?.();
    if (!o) return base;
    const out = { ...base } as Record<string, unknown>;
    for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
    return out as UiMessages[K];
  });
}

/**
 * The locale to format dates and numbers with: the component's own `locale` prop, else the
 * provider's, else en-US until mounted and the browser's language after, so the server and the
 * first client render agree. Call it during component setup.
 */
export function useFormatLocale(own?: () => string | undefined): Accessor<string> {
  const ctx = useContext(I18nContext);
  const [mounted, setMounted] = createSignal(false);
  onSettled(() => {
    setMounted(true);
  });
  return () => own?.() ?? ctx.locale() ?? (mounted() && typeof navigator !== "undefined" ? navigator.language : "en-US");
}

/** Paths whose word is plain text, for `LocaleText`. */
export type UiTextPath = { [P in keyof UiFlatMessages]: UiFlatMessages[P] extends string ? P : never }[keyof UiFlatMessages];

/** One built-in word as text: `<LocaleText path="outline.backToTop" />`. */
export function LocaleText(props: { path: UiTextPath }) {
  const { t } = useI18n();
  return <>{t(props.path) as string}</>;
}
