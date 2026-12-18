import { createContext, useContext, type Context, type ReactElement, type ReactNode } from 'react';

/**
 * The context an application provides its language through. It is created once and kept on
 * `globalThis` under a registry symbol for the reason the label context and the portal target's
 * are (ADR 0020): if the dependency tree resolves two copies of this package, a module-level
 * `createContext()` would give each copy its own, and the families would silently fall back to the
 * document's language. The key is not the Vue package's: a Vue provider does not feed a React
 * tree, on purpose.
 */
const LANGUAGE_KEY = Symbol.for('noix.brix.ui-language.react');

const store = globalThis as unknown as Record<symbol, Context<string | undefined> | undefined>;
const LanguageContext: Context<string | undefined> = (store[LANGUAGE_KEY] ??= createContext<
    string | undefined
>(undefined));

/**
 * Says the language once for everything below it, the counterpart of the Vue package's
 * `createUiLanguage` plugin and `provideUiLanguage`: `<UiLanguageProvider language="de-CH">`. The
 * families that write dates, times, numbers, money or time zones (the date components, the
 * calendar view, the money field, the time zone select, the cron field, the relative time, the
 * timeline, the sparkline, the timer chip, the segmented bar, the meter, the filter check menu and
 * the text limit counter) read it when they are given no `locale` of their own. A provider further
 * down names a subtree's own language and wins over an outer one.
 *
 * Without it a family reads the document's `lang` where it read it before, and the segmented bar,
 * the meter, the filter check menu and the text limit counter keep the runtime's own language. It
 * touches no `window` or `document`.
 */
export function UiLanguageProvider({
    language,
    children,
}: {
    language: string;
    children: ReactNode;
}): ReactElement {
    return <LanguageContext value={language}>{children}</LanguageContext>;
}

/**
 * The provided language, or `undefined` where nothing above the calling component provides one.
 * Never the document's `lang`: a family reads that itself.
 */
export function useUiLanguage(): string | undefined {
    return useContext(LanguageContext);
}
