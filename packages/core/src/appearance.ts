/**
 * Applies the things a user can choose about how the interface looks to the
 * document root: the named theme, the colour mode, the two density axes and the content
 * width — and one the application chooses for its device, the control size (ADR 0027). All
 * of them are attributes or a class on `document.documentElement`, and each
 * choice is remembered — in `localStorage` unless `setAppearanceStorage` names another
 * storage — so the next page load can apply it before anything else answers.
 *
 * The theme stylesheets bind their roles under `[data-brix-theme='<name>']` for light
 * and under `.dark [data-brix-theme='<name>']` / `[data-brix-theme='<name>'].dark` for
 * dark, so the theme attribute and the `dark` class belong on the same element.
 *
 * Anything on screen that shows the current appearance — a picker, a preview — can
 * follow these changes with `subscribeAppearance`, rather than watching the document.
 */

export type ThemePreference = 'light' | 'dark' | 'system';
/** The table density's four steps, roomiest first: comfortable, normal, compact, dense. */
export type TableDensity = 'comfortable' | 'normal' | 'compact' | 'dense';
export type PageDensity = 'normal' | 'compact' | 'dense';
/** The control size: `normal`, or `touch` for a screen used by finger (ADR 0027). */
export type ControlSize = 'normal' | 'touch';
export type ContentWidth = 'full' | 'boxed';

const PREFERENCES: readonly string[] = ['light', 'dark', 'system'] satisfies ThemePreference[];
const TABLE_DENSITIES: readonly string[] = [
    'comfortable',
    'normal',
    'compact',
    'dense',
] satisfies TableDensity[];
const PAGE_DENSITIES: readonly string[] = ['normal', 'compact', 'dense'] satisfies PageDensity[];
const CONTROL_SIZES: readonly string[] = ['normal', 'touch'] satisfies ControlSize[];
const CONTENT_WIDTHS: readonly string[] = ['full', 'boxed'] satisfies ContentWidth[];
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

// Storage access. Browsers throw on both reads and writes (private mode, blocked
// site data), and neither may stop the document from being themed.

/**
 * Where the appearance choices are remembered: a synchronous `read`, because it has to answer
 * before first paint, and a `write` that may return a promise (a server round trip, say). A
 * rejected write is swallowed, as a throwing one is: the choice stays applied for the page load,
 * just not remembered. A `read` that throws reads as nothing stored.
 *
 * `read` need not return what `write` was just given. An adapter that reads a snapshot the server
 * rendered and posts its writes lags by a whole page load, and one whose write fails keeps the
 * older value. Core therefore answers a key it wrote in this page load with the value it wrote,
 * and asks the storage only for the keys it has not written; setting another storage forgets them,
 * setting the one in force again does not. `localStorage`, the default, reads back what it was
 * given and is asked every time, except for a key whose last write it refused (a full quota): that
 * key answers with the refused value until a write to it succeeds.
 */
export interface AppearanceStorage {
    read(key: string): string | null;
    write(key: string, value: string): void | Promise<void>;
}

/** `localStorage`, looked up on every call so a page without one (a server) throws, and is caught. */
const LOCAL_STORAGE: AppearanceStorage = {
    read: (key) => localStorage.getItem(key),
    write: (key, value) => localStorage.setItem(key, value),
};

let storage: AppearanceStorage = LOCAL_STORAGE;

/**
 * What core wrote, per key, in this page load: every write to a storage other than `localStorage`,
 * and a write `localStorage` refused. It answers before the storage does, so a lagging or failing
 * storage cannot make a control show a stale choice. Module state, like the storage in force and
 * the listener set: a second copy of core in the tree has its own.
 */
const written = new Map<string, string>();

/**
 * Choose where every `apply*`, `init*` and `initAppearance` reads and writes the choices from
 * now on: `cookieStorage()`, or an application's own adapter. `null` restores the default,
 * `localStorage`, which is also what a page that never calls this gets. The keys are the same
 * whatever the storage. Call it before `initAppearance`, so the first read already goes there.
 * Setting the storage already in force again changes nothing, so a setup that re-runs is safe.
 */
export function setAppearanceStorage(next: AppearanceStorage | null): void {
    const resolved = next ?? LOCAL_STORAGE;
    // The storage in force set again (a setup that runs twice) keeps what was written to it.
    if (resolved === storage) return;
    storage = resolved;
    written.clear();
}

function readStored(storageKey: string): string | null {
    const remembered = written.get(storageKey);
    if (remembered !== undefined) return remembered;
    try {
        return storage.read(storageKey);
    } catch {
        return null;
    }
}

/**
 * What the storage in force holds under `key`, for a control that shows the stored choice (the
 * appearance picker tells 'system' from the colour it resolves to this way). A storage that
 * throws reads as nothing stored, as it does for the `init*` functions. A key core wrote in this
 * page load answers with that value, whatever the storage reads (see `AppearanceStorage`).
 */
export function readAppearance(key: string): string | null {
    return readStored(key);
}

function persist(storageKey: string, value: string): void {
    const local = storage === LOCAL_STORAGE;
    if (!local) written.set(storageKey, value);
    try {
        const result = storage.write(storageKey, value);
        // localStorage took it, so it reads it back; a page that clears it sees it cleared.
        if (local) written.delete(storageKey);
        if (result !== undefined && typeof (result as Promise<void>).then === 'function') {
            (result as Promise<void>).then(undefined, () => {
                // A rejected write is a storage error like any other: applied, not remembered.
            });
        }
    } catch {
        // Storage disabled or full: the choice is applied for this page load, just not
        // remembered. localStorage may still read the older value, so the key answers from here.
        if (local) written.set(storageKey, value);
    }
}

/** What `cookieStorage` is told; every field is optional. */
export interface CookieStorageOptions {
    /** The cookie's `Domain`, for a parent domain several hosts share; none by default. */
    domain?: string;
    /** The cookie's `Path`; `/` by default. */
    path?: string;
    /** The cookie's `Max-Age` in seconds; one year (31536000) by default. */
    maxAge?: number;
    /** The cookie's `SameSite`; `lax` by default. A browser refuses `none` without `secure`. */
    sameSite?: 'lax' | 'strict' | 'none';
    /** Whether the cookie is `Secure`; by default, whether the page is served over `https:`. */
    secure?: boolean;
}

const COOKIE_MAX_AGE = 31_536_000;

/** A cookie attribute's value, cut at the first `;` so that it cannot add an attribute. */
function attribute(value: string | undefined): string {
    return (value ?? '').split(';')[0]!.trim();
}
const SAME_SITE = { lax: 'Lax', strict: 'Strict', none: 'None' } as const;

/**
 * An `AppearanceStorage` that keeps each choice in a cookie, so a server (or the boot script
 * with `source: 'cookie'`) can read it before the page is drawn. Defaults: path `/`, max-age one
 * year, `SameSite=Lax`, `Secure` when the page is `https:`, and no domain, which is the current
 * host only; a parent domain shared by several hosts is the caller's `domain`. Names and values
 * are `encodeURIComponent`-encoded. Where `document` does not exist (a server render) it reads
 * `null` and writes nothing, so it can be created anywhere.
 *
 * `path` and `domain` are the application's own settings, not a user's input; each is cut at its
 * first `;` all the same, so neither can add an attribute to the cookie. With two cookies of one
 * name on different paths, `read` returns the first the browser lists.
 */
export function cookieStorage(options: CookieStorageOptions = {}): AppearanceStorage {
    const maxAge =
        typeof options.maxAge === 'number' && Number.isFinite(options.maxAge)
            ? Math.max(0, Math.floor(options.maxAge))
            : COOKIE_MAX_AGE;
    const sameSite = SAME_SITE[options.sameSite ?? 'lax'] ?? SAME_SITE.lax;
    const path = attribute(options.path) || '/';
    const domain = attribute(options.domain);

    return {
        read(key) {
            if (typeof document === 'undefined') return null;
            const name = `${encodeURIComponent(key)}=`;
            for (const pair of document.cookie ? document.cookie.split('; ') : []) {
                if (!pair.startsWith(name)) continue;
                try {
                    return decodeURIComponent(pair.slice(name.length));
                } catch {
                    return null;
                }
            }
            return null;
        },
        write(key, value) {
            if (typeof document === 'undefined') return;
            const secure =
                options.secure ??
                (typeof location !== 'undefined' && location.protocol === 'https:');
            const parts = [
                `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
                `Path=${path}`,
            ];
            if (domain) parts.push(`Domain=${domain}`);
            parts.push(`Max-Age=${maxAge}`, `SameSite=${sameSite}`);
            if (secure) parts.push('Secure');
            document.cookie = parts.join('; ');
        },
    };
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
 * Every table density rule is keyed on `comfortable`, `compact` or `dense`, so 'normal' must
 * leave no attribute behind rather than write `data-brix-table-density="normal"`.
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

// Control size

/**
 * Narrow an untrusted value to a control size; anything unrecognised becomes 'normal'. It reads
 * a value, not the page: with the attribute written into the application's own markup and
 * nothing stored, the stored value narrows to 'normal' while the page is at touch size. The live
 * size is the attribute, `document.documentElement.dataset.brixControlSize`.
 */
export function asControlSize(value: unknown): ControlSize {
    return typeof value === 'string' && CONTROL_SIZES.includes(value)
        ? (value as ControlSize)
        : 'normal';
}

/**
 * The control size the document root carries now: 'touch' while `data-brix-control-size` says
 * so, 'normal' otherwise, and 'normal' where there is no document (a server render). It reads
 * the attribute, whoever wrote it: `applyControlSize`, the boot script, or the application's own
 * markup. A size set on a subtree is not the root's and reads as 'normal' here. Call it when a
 * layout decision is made (a panel opening), not while rendering: the attribute is not known to
 * a server, so a render that read it would differ between server and client.
 */
export function readControlSize(): ControlSize {
    if (typeof document === 'undefined') return 'normal';
    return asControlSize(document.documentElement.dataset.brixControlSize);
}

/**
 * The density axes' rule (invariant 5): every touch rule is keyed on `touch`, so 'normal'
 * leaves no `data-brix-control-size` attribute behind rather than writing the value.
 */
function setControlSize(size: ControlSize): void {
    if (size === 'normal') {
        delete document.documentElement.dataset.brixControlSize;
        return;
    }
    document.documentElement.dataset.brixControlSize = size;
}

/**
 * Apply the control size to the document root and remember it under `storageKey`. `touch` sizes
 * every reached control for a finger (48px targets, 18px type, from the tokens package's
 * `control-size.css`); `normal` deletes the attribute. The size is the application's setting
 * for its device rather than a person's preference, so an application usually calls this once,
 * or writes `data-brix-control-size="touch"` into its own markup — on the root, or on a subtree,
 * which then does not reach a panel portalled out of it.
 */
export function applyControlSize(size: ControlSize, storageKey: string): void {
    setControlSize(size);
    persist(storageKey, size);
    notify();
}

/**
 * Apply the remembered control size. Unlike the densities, nothing stored (or a value that is
 * not a size, or a storage that cannot be read) leaves the document as it is, so a size written
 * into the application's own markup survives; a stored 'normal' deletes the attribute, a
 * hand-written one included. That is kept on purpose (ADR 0027): one `applyControlSize('normal')`
 * on a device takes a hand-written size away on every later load until the key is cleared.
 */
export function initControlSize(storageKey: string): void {
    const stored = readStored(storageKey);
    if (typeof stored === 'string' && CONTROL_SIZES.includes(stored)) {
        setControlSize(stored as ControlSize);
    }
}

// Content width

/** Narrow an untrusted value to a content width; anything unrecognised becomes 'full'. */
export function asContentWidth(value: unknown): ContentWidth {
    return typeof value === 'string' && CONTENT_WIDTHS.includes(value)
        ? (value as ContentWidth)
        : 'full';
}

/**
 * The density rule (invariant 5) for the content-width axis: 'full' is the default and leaves no
 * attribute behind, so only `data-brix-content-width="boxed"` is ever written.
 */
function setContentWidth(width: ContentWidth): void {
    if (width === 'full') {
        delete document.documentElement.dataset.brixContentWidth;
        return;
    }
    document.documentElement.dataset.brixContentWidth = width;
}

/**
 * Apply the content width to the document root and remember it under `storageKey`. 'boxed'
 * writes `data-brix-content-width="boxed"`; 'full' removes the attribute. A frame given
 * `contentWidth="preference"` follows it (`FrameSidebar`). No theme touches it.
 */
export function applyContentWidth(width: ContentWidth, storageKey: string): void {
    setContentWidth(width);
    persist(storageKey, width);
    notify();
}

/** Apply the remembered content width. Missing, unknown or unreadable storage means 'full'. */
export function initContentWidth(storageKey: string): void {
    setContentWidth(asContentWidth(readStored(storageKey)));
}

/**
 * The content width the document root carries now: 'boxed' while the attribute says so, 'full'
 * otherwise, and 'full' where there is no document (a server render).
 */
export function readContentWidth(): ContentWidth {
    if (typeof document === 'undefined') return 'full';
    return asContentWidth(document.documentElement.dataset.brixContentWidth);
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

/** Whether 'system' is the preference in force, also where the browser cannot be asked for it. */
let followsSystem = false;

function setMode(preference: ThemePreference): void {
    followsSystem = preference === 'system';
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
 * The colour-mode preference in force, for a control that shows it: what is stored under
 * `storageKey`, else 'system' while the page follows the system by its default mode
 * (`initAppearance`'s `defaultMode`), else the colour the `dark` class says. The class alone
 * cannot tell 'system' from the colour it resolves to. Needs a document.
 */
export function readThemePreference(storageKey: string): ThemePreference {
    const stored = readStored(storageKey);
    if (stored !== null && PREFERENCES.includes(stored)) return stored as ThemePreference;
    if (followsSystem) return 'system';
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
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
 * is `initThemeName`. Missing, unknown or unreadable storage means `fallback`, which is
 * 'light' unless the application gives its own default mode.
 */
export function initTheme(storageKey: string, fallback: ThemePreference = 'light'): void {
    const stored = readStored(storageKey);
    setMode(
        typeof stored === 'string' && PREFERENCES.includes(stored)
            ? (stored as ThemePreference)
            : asThemePreference(fallback),
    );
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
 * `<prefix>.pageDensity`, and the control size from `<prefix>.controlSize` (left as the
 * document has it when nothing is stored; see `initControlSize`). Call it before first paint. A theme's roles only exist
 * under `[data-brix-theme='<name>']`, so a visitor with nothing stored would otherwise
 * get a page with no tokens bound; `fallbackTheme` is bound for them, and defaults
 * to the brand-free reference theme.
 *
 * `knownThemes` is the list of theme names the application imports a stylesheet for. Pass
 * it: a stored name outside it then falls back to `fallbackTheme` instead of being written
 * onto the document, where it would match no rule and unbind every role. Omitted, any
 * stored name is applied as it stands — see `initThemeName`.
 *
 * `options.defaultMode` is the colour mode for a visitor with nothing usable stored, 'light'
 * when it is not given. `options.contentWidth: true` also applies `<prefix>.contentWidth`
 * (`initContentWidth`); without it that key is not read, so the call does what it did before the
 * axis existed. Every key is read through the storage in force
 * (`setAppearanceStorage`). To apply the same before any bundle has loaded, put
 * `appearanceBootScript` in the document's head, with the same options.
 */
export function initAppearance(
    prefix: string,
    fallbackTheme = 'graphite',
    knownThemes: readonly string[] = [],
    options: { defaultMode?: ThemePreference; contentWidth?: boolean } = {},
): void {
    initThemeName(`${prefix}.theme`, fallbackTheme, knownThemes);
    initTheme(`${prefix}.mode`, options.defaultMode);
    initTableDensity(`${prefix}.tableDensity`);
    initPageDensity(`${prefix}.pageDensity`);
    initControlSize(`${prefix}.controlSize`);
    if (options.contentWidth === true) initContentWidth(`${prefix}.contentWidth`);
}
