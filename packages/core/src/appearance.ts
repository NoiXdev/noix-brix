/**
 * Applies the four things a user can choose about how the interface looks to the
 * document root: the named theme, the colour mode, and the two density axes. All
 * of them are attributes or a class on `document.documentElement`, and each
 * choice is remembered in `localStorage` so the next page load can apply it
 * before anything else answers.
 *
 * The theme stylesheets bind their roles under `[data-brix-theme='<name>']` for light
 * and under `.dark [data-brix-theme='<name>']` / `[data-brix-theme='<name>'].dark` for
 * dark, so the theme attribute and the `dark` class belong on the same element.
 *
 * Anything on screen that shows the current appearance — a picker, a preview — can
 * follow these changes with `subscribeAppearance`, rather than watching the document.
 */

export type ThemePreference = 'light' | 'dark' | 'system';
export type TableDensity = 'normal' | 'compact' | 'dense';
export type PageDensity = 'normal' | 'compact' | 'dense';

const PREFERENCES: readonly string[] = ['light', 'dark', 'system'] satisfies ThemePreference[];
const TABLE_DENSITIES: readonly string[] = ['normal', 'compact', 'dense'] satisfies TableDensity[];
const PAGE_DENSITIES: readonly string[] = ['normal', 'compact', 'dense'] satisfies PageDensity[];
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

// Storage access. Browsers throw on both reads and writes (private mode, blocked
// site data), and neither may stop the document from being themed.

function readStored(storageKey: string): string | null {
    try {
        return localStorage.getItem(storageKey);
    } catch {
        return null;
    }
}

function persist(storageKey: string, value: string): void {
    try {
        localStorage.setItem(storageKey, value);
    } catch {
        // Storage disabled: the choice is applied for this page load, just not remembered.
    }
}

// Notification. Two things change the document behind the back of whatever is on screen:
// another part of the application calling an `apply*` function, and this module's own
// OS-scheme listener flipping the `dark` class while the preference is 'system'. A control
// that shows the current appearance has to hear about both, and reverse-engineering them
// from the DOM would be guessing at events this module is in a position to announce.

const listeners = new Set<() => void>();

/**
 * Be told whenever the applied appearance changes — any `apply*` call, and the OS flipping
 * its colour scheme while the preference is 'system'. The listener is called after the
 * change has been applied to the document and persisted, so it can simply read the current
 * state back. Returns the unsubscribe.
 *
 * Two limits worth knowing: a change made in ANOTHER browser tab is not reported (this
 * module has no cross-tab propagation at all), and neither is an application writing
 * `data-brix-theme` or the `dark` class onto the document itself instead of calling these
 * functions.
 */
export function subscribeAppearance(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

/**
 * Synchronous, and deliberately forgiving: a listener that throws must not stop the others
 * from being told, and must not turn an appearance change — which has already happened —
 * into a failed call for whoever asked for it.
 */
function notify(): void {
    for (const listener of [...listeners]) {
        try {
            listener();
        } catch {
            // Not this module's error to handle, and not a reason to abandon the rest.
        }
    }
}

// Density

/** Narrow an untrusted value to a table density; anything unrecognised becomes 'normal'. */
export function asTableDensity(value: unknown): TableDensity {
    return typeof value === 'string' && TABLE_DENSITIES.includes(value)
        ? (value as TableDensity)
        : 'normal';
}

/** Narrow an untrusted value to a page density; anything unrecognised becomes 'normal'. */
export function asPageDensity(value: unknown): PageDensity {
    return typeof value === 'string' && PAGE_DENSITIES.includes(value)
        ? (value as PageDensity)
        : 'normal';
}

/**
 * Every density rule is keyed on `compact` or `dense`, so 'normal' must leave no
 * attribute behind rather than write `data-brix-table-density="normal"`.
 */
function setTableDensity(density: TableDensity): void {
    if (density === 'normal') {
        delete document.documentElement.dataset.brixTableDensity;
        return;
    }
    document.documentElement.dataset.brixTableDensity = density;
}

/**
 * Same rule for the page axis, which lives in `data-brix-page-density`, separate from the
 * table's.
 */
function setPageDensity(density: PageDensity): void {
    if (density === 'normal') {
        delete document.documentElement.dataset.brixPageDensity;
        return;
    }
    document.documentElement.dataset.brixPageDensity = density;
}

/** Apply the table density to the document root and remember it under `storageKey`. */
export function applyTableDensity(density: TableDensity, storageKey: string): void {
    setTableDensity(density);
    persist(storageKey, density);
    notify();
}

/** Apply the page density to the document root and remember it under `storageKey`. */
export function applyPageDensity(density: PageDensity, storageKey: string): void {
    setPageDensity(density);
    persist(storageKey, density);
    notify();
}

/** Apply the remembered table density. Missing, unknown or unreadable storage means 'normal'. */
export function initTableDensity(storageKey: string): void {
    setTableDensity(asTableDensity(readStored(storageKey)));
}

/** Apply the remembered page density. Missing, unknown or unreadable storage means 'normal'. */
export function initPageDensity(storageKey: string): void {
    setPageDensity(asPageDensity(readStored(storageKey)));
}

// Colour mode

/**
 * The one OS-scheme subscription this module ever holds. Non-null exactly while
 * the active preference is 'system'; kept so it can be removed again and so a
 * repeated 'system' never registers a second listener.
 */
let systemScheme: MediaQueryList | null = null;

function setDark(dark: boolean): void {
    document.documentElement.classList.toggle('dark', dark);
}

function onSystemSchemeChange(event: MediaQueryListEvent): void {
    setDark(event.matches);
    // The applied colour just changed without anyone asking for it, which is exactly the
    // case a control on screen cannot see coming.
    notify();
}

function stopFollowingSystem(): void {
    systemScheme?.removeEventListener('change', onSystemSchemeChange);
    systemScheme = null;
}

function followSystem(): void {
    if (typeof window.matchMedia !== 'function') {
        // No way to ask the OS: stay on the safe default instead of throwing.
        setDark(false);
        return;
    }
    if (systemScheme === null) {
        systemScheme = window.matchMedia(DARK_SCHEME_QUERY);
        systemScheme.addEventListener('change', onSystemSchemeChange);
    }
    setDark(systemScheme.matches);
}

function setMode(preference: ThemePreference): void {
    if (preference === 'system') {
        followSystem();
        return;
    }
    stopFollowingSystem();
    setDark(preference === 'dark');
}

/** Narrow an untrusted value to a colour-mode preference; anything unrecognised becomes 'light'. */
export function asThemePreference(value: unknown): ThemePreference {
    return typeof value === 'string' && PREFERENCES.includes(value)
        ? (value as ThemePreference)
        : 'light';
}

/**
 * Apply the colour MODE (light, dark or system) by toggling the `dark` class on the
 * document root, and persist it under `storageKey`. Despite the name this is not the
 * named theme; that is `applyThemeName`. 'system' follows prefers-color-scheme and
 * keeps following it until another preference is applied; what is stored is 'system'
 * itself, not the colour it currently resolves to.
 */
export function applyTheme(preference: ThemePreference, storageKey: string): void {
    setMode(preference);
    persist(storageKey, preference);
    notify();
}

/**
 * Apply the remembered colour MODE (light, dark or system), not the named theme; that
 * is `initThemeName`. Missing, unknown or unreadable storage means 'light'.
 */
export function initTheme(storageKey: string): void {
    setMode(asThemePreference(readStored(storageKey)));
}

// Named theme

/**
 * Narrow an untrusted theme name to one of `known`; anything else becomes `fallback`. The
 * same shape as `asTableDensity` and `asThemePreference`, with the list passed in rather
 * than built in, because this package deliberately holds no registry of theme names: a
 * theme is a CSS file an application chooses to import, and only the application knows
 * which ones it did.
 *
 * An EMPTY `known` therefore means "no list to check against", not "no name is valid": any
 * non-blank name is kept, which is what every caller that passes no list gets. A blank name
 * is never a theme either way — `[data-brix-theme='']` matches no stylesheet.
 *
 * Matching is exact and case-sensitive, because a CSS attribute selector is.
 *
 * There is deliberately no console warning on a rejected name, for the reason the two
 * density axes have none: a package shipped as source has no reliable way to tell a
 * development build from a production one without reaching for one bundler's
 * `import.meta.env`, and a warning that fires in production is worse than the fallback it
 * announces. The fallback IS the message — the page comes up on a theme that exists.
 */
export function asThemeName(value: unknown, known: readonly string[], fallback: string): string {
    if (typeof value !== 'string') return fallback;
    const name = value.trim();
    if (name === '') return fallback;
    return known.length === 0 || known.includes(name) ? name : fallback;
}

/**
 * Apply the named THEME by writing it as `data-brix-theme` on the document root, and
 * persist it under `storageKey`. One value, replaced on each call. The name is
 * trimmed, and a blank one is ignored. This is not the
 * colour mode; that is `applyTheme`.
 *
 * Not validated against a list: the name comes from the application's own control (a
 * picker built from the names it ships), not from storage, and this is the call that puts
 * a name INTO storage. The reading side is where a stale one has to be caught.
 */
export function applyThemeName(theme: string, storageKey: string): void {
    const name = theme.trim();
    // A blank name is not a theme: `initThemeName` reads it as absent, so storing it
    // would only leave the page with an attribute that matches no stylesheet.
    if (name === '') return;
    document.documentElement.dataset.brixTheme = name;
    persist(storageKey, name);
    notify();
}

/**
 * Apply the remembered named THEME, not the colour mode; that is `initTheme`. Absent,
 * blank or unreadable storage applies `fallback`, and so does a stored name that is not
 * in `known`.
 *
 * Pass `known` — the names the application actually imports a stylesheet for. Without it
 * any stored string is written onto the document, and a name no stylesheet defines unbinds
 * all 71 roles at once: every utility built on them resolves to nothing, which is a blank
 * page with nothing on the console. Storage goes stale on its own, so this is not a
 * hypothetical hostile value — renaming or retiring a theme leaves the old name behind in
 * every browser that had chosen it.
 *
 * The corrected name is NOT written back: this function reads, and a visitor whose theme
 * returns under its old name gets it back.
 */
export function initThemeName(
    storageKey: string,
    fallback: string,
    known: readonly string[] = [],
): void {
    document.documentElement.dataset.brixTheme = asThemeName(
        readStored(storageKey),
        known,
        fallback,
    );
}

// One call

/**
 * Apply everything a user has chosen, from the keys `<prefix>.theme` (the theme's
 * name), `<prefix>.mode` (light, dark or system), `<prefix>.tableDensity` and
 * `<prefix>.pageDensity`. Call it before first paint. A theme's roles only exist
 * under `[data-brix-theme='<name>']`, so a visitor with nothing stored would otherwise
 * get a page with no tokens bound; `fallbackTheme` is bound for them, and defaults
 * to the brand-free reference theme.
 *
 * `knownThemes` is the list of theme names the application imports a stylesheet for. Pass
 * it: a stored name outside it then falls back to `fallbackTheme` instead of being written
 * onto the document, where it would match no rule and unbind every role. Omitted, any
 * stored name is applied as it stands — see `initThemeName`.
 */
export function initAppearance(
    prefix: string,
    fallbackTheme = 'graphite',
    knownThemes: readonly string[] = [],
): void {
    initThemeName(`${prefix}.theme`, fallbackTheme, knownThemes);
    initTheme(`${prefix}.mode`);
    initTableDensity(`${prefix}.tableDensity`);
    initPageDensity(`${prefix}.pageDensity`);
}
