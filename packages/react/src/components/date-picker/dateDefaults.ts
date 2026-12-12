import {
    DEFAULT_DATE_FORMAT,
    resolveDateFormat,
    resolveDateLocale,
    type DateFormatPattern,
    type WeekStart,
} from '@noix-dev/brix-core';

/**
 * The four settings a date field takes when it is not given its own: the language, the typed
 * format, the week start and (for the date and time field) the zone. Private: no provider sets
 * them yet, so the fields read the built-in defaults through `useDateDefaults()`, and a root
 * setting can later be put behind that one function without touching a field.
 */
export interface DateDefaultSettings {
    locale?: string;
    format?: 'locale' | DateFormatPattern;
    weekStart?: WeekStart;
    timeZone?: string;
}

/** The built-in defaults: no language of its own (the document's), `DD.MM.YYYY`, Monday, no zone. */
const BUILT_IN: Readonly<DateDefaultSettings> = Object.freeze({
    format: DEFAULT_DATE_FORMAT,
    weekStart: 'mon',
});

/**
 * The defaults a date field falls back to after its own props. A hook by name, so a context read
 * can stand behind it later without changing a field.
 */
export function useDateDefaults(): Readonly<DateDefaultSettings> {
    return BUILT_IN;
}

/** What a field resolves from its own settings and the defaults, once per render. */
export interface ResolvedDateSettings {
    /** The language the typed format and the week start are read from. */
    locale: string;
    /** The language handed to the panel: only one given by a prop or a default, else none. */
    panelLocale: string | undefined;
    format: DateFormatPattern;
    weekStart: WeekStart;
}

/**
 * Resolves a field's language, format and week start: its own prop, then the defaults, then the
 * built-in value. Without a language of its own the field reads `provided`, the language a
 * `UiLanguageProvider` gives, else `<html lang>`, as the panel does when it mounts, and hands the
 * panel none, so the panel keeps reading the provider and the document itself.
 */
export function resolveDateSettings(
    own: { locale?: string; format?: 'locale' | DateFormatPattern; weekStart?: WeekStart },
    defaults: Readonly<DateDefaultSettings>,
    provided?: string,
): ResolvedDateSettings {
    const given = own.locale ?? defaults.locale;
    const documentLang = typeof document !== 'undefined' ? document.documentElement.lang : '';
    const locale = resolveDateLocale(given ?? (provided || documentLang));

    return {
        locale,
        panelLocale: given === undefined ? undefined : locale,
        format: resolveDateFormat(own.format ?? defaults.format, locale),
        weekStart: own.weekStart ?? defaults.weekStart ?? 'mon',
    };
}
