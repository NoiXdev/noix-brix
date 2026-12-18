import {
    computed,
    inject,
    provide,
    toValue,
    type ComputedRef,
    type InjectionKey,
    type MaybeRefOrGetter,
    type Plugin,
} from 'vue';

/**
 * The key an application provides its language under. It comes from the global symbol registry
 * for the reason `labels.ts` gives: the provider and the families that read it may live in two
 * copies of this package, and a plain `Symbol()` would give each copy its own key, so the
 * families would silently fall back to the document's language.
 *
 * Module-private: callers go through `createUiLanguage`, `provideUiLanguage` and
 * `useUiLanguage`.
 */
const LANGUAGE_KEY: InjectionKey<ComputedRef<string | undefined>> =
    Symbol.for('noix.brix.ui-language');

/**
 * A Vue plugin: `app.use(createUiLanguage('de-CH'))` says the language once for the application.
 * The families that write dates, times, numbers, money or time zones (the date components, the
 * calendar view, the money field, the time zone select, the cron field, the relative time, the
 * timeline, the sparkline, the timer chip, the segmented bar, the meter, the filter check menu and
 * the text limit counter) read it when they are given no `locale` of their own. For the date
 * pickers and the calendar view, a date defaults provider's `locale` still comes before it.
 *
 * Without it a family reads the document's `lang`, but only once it has mounted, so that a
 * server render and the client's first render agree; until then it writes in its own default
 * language. The segmented bar, the meter, the filter check menu and the text limit counter never
 * read the document's `lang`: without a language they keep the runtime's own, as they did before.
 * Give the language here when the application renders on a server, so the server's markup is
 * already in it. Nothing here touches `window` or `document`.
 */
export function createUiLanguage(language: string): Plugin {
    return {
        install(app) {
            app.provide(
                LANGUAGE_KEY,
                computed(() => language),
            );
        },
    };
}

/**
 * The same for a subtree, called in `setup`: everything below the calling component reads this
 * language when it is given no `locale` of its own, in place of an outer provider's. The source
 * may be reactive, so switching it rewrites every family below that reads it.
 */
export function provideUiLanguage(language: MaybeRefOrGetter<string>): void {
    provide(
        LANGUAGE_KEY,
        computed(() => toValue(language)),
    );
}

/**
 * The provided language, or `undefined` where nothing above the calling component provides one.
 * Never the document's `lang`: a family reads that itself, after it has mounted. Called in
 * `setup`.
 */
export function useUiLanguage(): ComputedRef<string | undefined> {
    const provided = inject(LANGUAGE_KEY, null);

    return computed(() => provided?.value);
}
