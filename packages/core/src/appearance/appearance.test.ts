import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Appearance = typeof import('../index');

const KEY = 'k';
const root = () => document.documentElement;
const isDark = () => root().classList.contains('dark');

/**
 * jsdom has no matchMedia, so every test that touches 'system' installs this
 * stand-in. It behaves like a real MediaQueryList where it matters: listeners
 * are a set, removeEventListener really removes, and `dispatch` only reaches
 * what is still registered, so "stops following" cannot pass vacuously.
 */
function stubMatchMedia(initiallyMatches: boolean) {
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const mql = {
        matches: initiallyMatches,
        media: '(prefers-color-scheme: dark)',
        addEventListener: vi.fn((type: string, listener: (event: MediaQueryListEvent) => void) => {
            if (type === 'change') listeners.add(listener);
        }),
        removeEventListener: vi.fn(
            (type: string, listener: (event: MediaQueryListEvent) => void) => {
                if (type === 'change') listeners.delete(listener);
            },
        ),
    };
    const matchMedia = vi.fn(() => mql as unknown as MediaQueryList);
    vi.stubGlobal('matchMedia', matchMedia);

    return {
        matchMedia,
        mql,
        listenerCount: () => listeners.size,
        /** The OS flips its colour scheme: update `matches`, notify what is registered. */
        dispatch(matches: boolean) {
            mql.matches = matches;
            for (const listener of [...listeners]) {
                listener({ matches } as MediaQueryListEvent);
            }
        },
    };
}

/**
 * Replace `localStorage` with an object whose reads and writes both throw (what a
 * browser does in private mode or with site data blocked), run `body`, and always
 * put the real object back, even when an assertion inside `body` fails. A leaked
 * broken global would poison every test that runs after it.
 */
function withBrokenLocalStorage(body: () => void): void {
    const real = Object.getOwnPropertyDescriptor(window, 'localStorage');
    const broken = {
        getItem() {
            throw new Error('storage disabled');
        },
        setItem() {
            throw new Error('storage disabled');
        },
        removeItem() {
            throw new Error('storage disabled');
        },
        clear() {
            throw new Error('storage disabled');
        },
    };
    Object.defineProperty(window, 'localStorage', { configurable: true, value: broken });
    try {
        body();
    } finally {
        if (real) Object.defineProperty(window, 'localStorage', real);
        else delete (window as { localStorage?: unknown }).localStorage;
    }
}

function resetDocument() {
    delete root().dataset.brixTableDensity;
    delete root().dataset.brixPageDensity;
    delete root().dataset.brixControlSize;
    delete root().dataset.brixContentWidth;
    delete root().dataset.brixTheme;
    root().classList.remove('dark');
    localStorage.clear();
}

describe('appearance', () => {
    let m: Appearance;

    beforeEach(async () => {
        // The module keeps one MediaQueryList listener at module level; a fresh
        // copy per test means no test inherits another's subscription.
        vi.resetModules();
        m = await import('../index');
        resetDocument();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        resetDocument();
    });

    describe('asTableDensity', () => {
        it('keeps the three known densities', () => {
            expect(m.asTableDensity('normal')).toBe('normal');
            expect(m.asTableDensity('compact')).toBe('compact');
            expect(m.asTableDensity('dense')).toBe('dense');
        });

        it('keeps comfortable, the roomiest of the four steps', () => {
            expect(m.asTableDensity('comfortable')).toBe('comfortable');
        });

        it('reads a value that is none of the four as normal, its spelling exactly', () => {
            expect(m.asTableDensity('Comfortable')).toBe('normal');
            expect(m.asTableDensity('roomy')).toBe('normal');
        });

        it('reads anything else as normal', () => {
            expect(m.asTableDensity('tiny')).toBe('normal');
            expect(m.asTableDensity(null)).toBe('normal');
            expect(m.asTableDensity(undefined)).toBe('normal');
            expect(m.asTableDensity(42)).toBe('normal');
        });
    });

    describe('applyTableDensity', () => {
        it('writes comfortable on the document root, where normal writes nothing', () => {
            m.applyTableDensity('comfortable', KEY);
            expect(root().getAttribute('data-brix-table-density')).toBe('comfortable');
            expect(localStorage.getItem(KEY)).toBe('comfortable');
        });

        it('marks the document root and remembers the choice', () => {
            m.applyTableDensity('dense', KEY);
            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(localStorage.getItem(KEY)).toBe('dense');
        });

        it('leaves no mark for normal, so the density rules do not match', () => {
            m.applyTableDensity('compact', KEY);
            m.applyTableDensity('normal', KEY);
            expect(root().hasAttribute('data-brix-table-density')).toBe(false);
            expect(localStorage.getItem(KEY)).toBe('normal');
        });
    });

    describe('initTableDensity', () => {
        it('applies a remembered comfortable as a written value', () => {
            localStorage.setItem(KEY, 'comfortable');
            m.initTableDensity(KEY);
            expect(root().getAttribute('data-brix-table-density')).toBe('comfortable');
        });

        it('applies the remembered density', () => {
            localStorage.setItem(KEY, 'compact');
            m.initTableDensity(KEY);
            expect(root().dataset.brixTableDensity).toBe('compact');
        });

        it('falls back to normal for a stored value it does not know', () => {
            localStorage.setItem('k.tableDensity', 'banana');
            m.initTableDensity('k.tableDensity');
            expect(root().dataset.brixTableDensity).toBeUndefined();
        });

        it('falls back to normal when nothing is stored', () => {
            root().dataset.brixTableDensity = 'dense';
            m.initTableDensity(KEY);
            expect(root().hasAttribute('data-brix-table-density')).toBe(false);
        });

        it('does not write back to storage', () => {
            const setItem = vi.spyOn(Storage.prototype, 'setItem');
            m.initTableDensity(KEY);
            expect(setItem).not.toHaveBeenCalled();
        });
    });

    describe('asPageDensity', () => {
        it('keeps the three known densities', () => {
            expect(m.asPageDensity('normal')).toBe('normal');
            expect(m.asPageDensity('compact')).toBe('compact');
            expect(m.asPageDensity('dense')).toBe('dense');
        });

        it('reads comfortable as normal, because it is a table step only', () => {
            expect(m.asPageDensity('comfortable')).toBe('normal');
        });

        it('reads anything else as normal', () => {
            expect(m.asPageDensity('x')).toBe('normal');
            expect(m.asPageDensity(null)).toBe('normal');
            expect(m.asPageDensity(undefined)).toBe('normal');
            expect(m.asPageDensity(42)).toBe('normal');
        });
    });

    describe('applyPageDensity', () => {
        it('marks the document root as data-brix-page-density and remembers the choice', () => {
            m.applyPageDensity('dense', KEY);
            expect(root().dataset.brixPageDensity).toBe('dense');
            expect(root().getAttribute('data-brix-page-density')).toBe('dense');
            expect(localStorage.getItem(KEY)).toBe('dense');
        });

        it('leaves no mark for normal', () => {
            m.applyPageDensity('compact', KEY);
            m.applyPageDensity('normal', KEY);
            expect(root().hasAttribute('data-brix-page-density')).toBe(false);
            expect(localStorage.getItem(KEY)).toBe('normal');
        });

        it('is independent of the table density', () => {
            m.applyTableDensity('dense', 'table');
            m.applyPageDensity('compact', KEY);
            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(root().dataset.brixPageDensity).toBe('compact');
        });
    });

    describe('initPageDensity', () => {
        it('applies the remembered density', () => {
            localStorage.setItem(KEY, 'compact');
            m.initPageDensity(KEY);
            expect(root().dataset.brixPageDensity).toBe('compact');
        });

        it('sets no mark for an unknown stored value', () => {
            localStorage.setItem(KEY, 'bogus');
            m.initPageDensity(KEY);
            expect(root().hasAttribute('data-brix-page-density')).toBe(false);
        });

        it('sets no mark when nothing is stored', () => {
            m.initPageDensity(KEY);
            expect(root().hasAttribute('data-brix-page-density')).toBe(false);
        });
    });

    describe('asControlSize', () => {
        it('keeps the two known sizes', () => {
            expect(m.asControlSize('normal')).toBe('normal');
            expect(m.asControlSize('touch')).toBe('touch');
        });

        it('reads anything else as normal', () => {
            expect(m.asControlSize('large')).toBe('normal');
            expect(m.asControlSize('Touch')).toBe('normal');
            expect(m.asControlSize(null)).toBe('normal');
            expect(m.asControlSize(undefined)).toBe('normal');
            expect(m.asControlSize(42)).toBe('normal');
        });
    });

    describe('readControlSize', () => {
        afterEach(() => root().removeAttribute('data-brix-control-size'));

        it('reads the root attribute, whoever wrote it', () => {
            expect(m.readControlSize()).toBe('normal');
            m.applyControlSize('touch', KEY);
            expect(m.readControlSize()).toBe('touch');
            m.applyControlSize('normal', KEY);
            expect(m.readControlSize()).toBe('normal');
            // Written into the application's own markup, with nothing stored.
            root().setAttribute('data-brix-control-size', 'touch');
            expect(m.readControlSize()).toBe('touch');
        });

        it('reads an unknown value, and a size on a subtree only, as normal', () => {
            root().setAttribute('data-brix-control-size', 'large');
            expect(m.readControlSize()).toBe('normal');
            root().removeAttribute('data-brix-control-size');
            const subtree = document.createElement('main');
            subtree.setAttribute('data-brix-control-size', 'touch');
            document.body.append(subtree);
            expect(m.readControlSize()).toBe('normal');
            subtree.remove();
        });
    });

    describe('applyControlSize', () => {
        it('marks the document root as data-brix-control-size and remembers the choice', () => {
            m.applyControlSize('touch', KEY);
            expect(root().getAttribute('data-brix-control-size')).toBe('touch');
            expect(localStorage.getItem(KEY)).toBe('touch');
        });

        it('leaves no mark for normal, so the touch rules do not match', () => {
            m.applyControlSize('touch', KEY);
            m.applyControlSize('normal', KEY);
            expect(root().hasAttribute('data-brix-control-size')).toBe(false);
            expect(localStorage.getItem(KEY)).toBe('normal');
        });

        it('is independent of both densities', () => {
            m.applyTableDensity('dense', 'table');
            m.applyPageDensity('compact', 'page');
            m.applyControlSize('touch', KEY);
            m.applyControlSize('normal', KEY);
            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(root().dataset.brixPageDensity).toBe('compact');
        });
    });

    describe('initControlSize', () => {
        it('applies the remembered size', () => {
            localStorage.setItem(KEY, 'touch');
            m.initControlSize(KEY);
            expect(root().dataset.brixControlSize).toBe('touch');
        });

        it('deletes the mark when normal is what was stored', () => {
            root().dataset.brixControlSize = 'touch';
            localStorage.setItem(KEY, 'normal');
            m.initControlSize(KEY);
            expect(root().hasAttribute('data-brix-control-size')).toBe(false);
        });

        it('leaves a size written into the markup alone when nothing is stored', () => {
            // A kiosk writes the attribute into its own document; unlike the densities, an
            // empty store must not undo the one setting the device needs.
            root().dataset.brixControlSize = 'touch';
            m.initControlSize(KEY);
            expect(root().dataset.brixControlSize).toBe('touch');
        });

        it('leaves the document alone for a stored value it does not know', () => {
            localStorage.setItem(KEY, 'huge');
            m.initControlSize(KEY);
            expect(root().hasAttribute('data-brix-control-size')).toBe(false);
            root().dataset.brixControlSize = 'touch';
            m.initControlSize(KEY);
            expect(root().dataset.brixControlSize).toBe('touch');
        });

        it('does not write back to storage', () => {
            const setItem = vi.spyOn(Storage.prototype, 'setItem');
            m.initControlSize(KEY);
            expect(setItem).not.toHaveBeenCalled();
        });
    });

    describe('the content width', () => {
        it('narrows anything but the two widths to full', () => {
            expect(m.asContentWidth('boxed')).toBe('boxed');
            expect(m.asContentWidth('full')).toBe('full');
            for (const value of ['page', 'BOXED', '', null, 3]) {
                expect(m.asContentWidth(value)).toBe('full');
            }
        });

        it('marks the root for boxed and remembers the choice', () => {
            m.applyContentWidth('boxed', 'k.contentWidth');
            expect(root().getAttribute('data-brix-content-width')).toBe('boxed');
            expect(localStorage.getItem('k.contentWidth')).toBe('boxed');
            expect(m.readContentWidth()).toBe('boxed');
        });

        // Invariant 5's rule on the content-width axis: the default writes no attribute.
        it('deletes the attribute for full', () => {
            m.applyContentWidth('boxed', 'k.contentWidth');
            m.applyContentWidth('full', 'k.contentWidth');
            expect(root().hasAttribute('data-brix-content-width')).toBe(false);
            expect(localStorage.getItem('k.contentWidth')).toBe('full');
            expect(m.readContentWidth()).toBe('full');
        });

        it('applies the remembered width, and full for anything else', () => {
            localStorage.setItem('k.contentWidth', 'boxed');
            m.initContentWidth('k.contentWidth');
            expect(root().dataset.brixContentWidth).toBe('boxed');
            localStorage.setItem('k.contentWidth', 'page');
            m.initContentWidth('k.contentWidth');
            expect(root().hasAttribute('data-brix-content-width')).toBe(false);
        });

        it('reads the stored width through the storage in force', () => {
            const map = new Map([['k.contentWidth', 'boxed']]);
            const read = vi.fn((key: string) => map.get(key) ?? null);
            m.setAppearanceStorage({ read, write: (key, value) => void map.set(key, value) });
            m.initContentWidth('k.contentWidth');
            expect(read).toHaveBeenCalledWith('k.contentWidth');
            expect(root().dataset.brixContentWidth).toBe('boxed');
            m.applyContentWidth('full', 'k.contentWidth');
            expect(map.get('k.contentWidth')).toBe('full');
            expect(localStorage.getItem('k.contentWidth')).toBeNull();
        });

        it('tells a subscriber about a change of the axis', () => {
            const listener = vi.fn(() => m.readContentWidth());
            m.subscribeAppearance(listener);
            m.applyContentWidth('boxed', 'k.contentWidth');
            expect(listener).toHaveBeenCalledTimes(1);
            expect(listener).toHaveLastReturnedWith('boxed');
        });

        it('is not read by initAppearance unless asked', () => {
            localStorage.setItem('k.contentWidth', 'boxed');
            const getItem = vi.spyOn(Storage.prototype, 'getItem');
            m.initAppearance('k');
            expect(getItem.mock.calls.map(([key]) => key)).not.toContain('k.contentWidth');
            expect(root().hasAttribute('data-brix-content-width')).toBe(false);

            m.initAppearance('k', 'graphite', [], { contentWidth: true });
            expect(root().dataset.brixContentWidth).toBe('boxed');
        });
    });

    describe('asThemePreference', () => {
        it('narrows a known preference', () => {
            expect(m.asThemePreference('light')).toBe('light');
            expect(m.asThemePreference('dark')).toBe('dark');
            expect(m.asThemePreference('system')).toBe('system');
        });

        it('narrows anything unrecognised to light', () => {
            for (const value of ['sepia', '', null, undefined, 42]) {
                expect(m.asThemePreference(value)).toBe('light');
            }
        });
    });

    describe('applyTheme', () => {
        it('adds the dark class and persists the choice', () => {
            m.applyTheme('dark', KEY);
            expect(isDark()).toBe(true);
            expect(localStorage.getItem(KEY)).toBe('dark');
        });

        it('removes the dark class for light', () => {
            root().classList.add('dark');
            m.applyTheme('light', KEY);
            expect(isDark()).toBe(false);
            expect(localStorage.getItem(KEY)).toBe('light');
        });

        it('follows prefers-color-scheme when system is chosen', () => {
            const media = stubMatchMedia(true);
            m.applyTheme('system', KEY);
            // The stub answers whatever it is asked, and jsdom cannot flip the
            // real scheme, so the query string itself is asserted: it is the
            // whole 'system' feature.
            expect(media.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
            expect(isDark()).toBe(true);
            expect(localStorage.getItem(KEY)).toBe('system');
        });

        it('re-themes when the OS flips while system is selected', () => {
            const media = stubMatchMedia(true);
            m.applyTheme('system', KEY);
            expect(isDark()).toBe(true);

            media.dispatch(false);
            expect(isDark()).toBe(false);

            media.dispatch(true);
            expect(isDark()).toBe(true);
        });

        it('stops following the OS after an explicit choice', () => {
            const media = stubMatchMedia(false);
            m.applyTheme('system', KEY);
            expect(media.listenerCount()).toBe(1);

            m.applyTheme('light', KEY);
            expect(media.listenerCount()).toBe(0);

            media.dispatch(true);
            expect(isDark()).toBe(false);
        });

        it('follows the OS again when system is re-selected after an explicit choice', () => {
            const media = stubMatchMedia(false);

            m.applyTheme('system', KEY);
            m.applyTheme('light', KEY);
            m.applyTheme('system', KEY);
            expect(media.listenerCount()).toBe(1);

            media.dispatch(true);
            expect(isDark()).toBe(true);
            media.dispatch(false);
            expect(isDark()).toBe(false);
        });

        it('registers a single listener however often system is applied', () => {
            const media = stubMatchMedia(false);

            m.applyTheme('system', KEY);
            m.applyTheme('system', KEY);
            m.applyTheme('system', KEY);

            expect(media.mql.addEventListener).toHaveBeenCalledTimes(1);
            expect(media.listenerCount()).toBe(1);
        });

        it('falls back to light when matchMedia is unavailable', () => {
            delete (window as { matchMedia?: unknown }).matchMedia;
            root().classList.add('dark');

            expect(() => m.applyTheme('system', KEY)).not.toThrow();

            expect(isDark()).toBe(false);
            expect(localStorage.getItem(KEY)).toBe('system');
        });
    });

    describe('initTheme (the colour mode)', () => {
        it('applies the stored preference', () => {
            localStorage.setItem(KEY, 'dark');
            m.initTheme(KEY);
            expect(isDark()).toBe(true);
        });

        it('defaults to light when nothing is stored', () => {
            root().classList.add('dark');
            m.initTheme(KEY);
            expect(isDark()).toBe(false);
        });

        it('follows the OS when system is what was stored', () => {
            localStorage.setItem(KEY, 'system');
            const media = stubMatchMedia(true);

            m.initTheme(KEY);
            expect(isDark()).toBe(true);

            media.dispatch(false);
            expect(isDark()).toBe(false);
        });

        it('says the preference in force, stored or by default', () => {
            const media = stubMatchMedia(true);
            m.initTheme(KEY, 'system');
            expect(m.readThemePreference(KEY)).toBe('system');
            media.dispatch(false);
            expect(m.readThemePreference(KEY)).toBe('system');

            m.initTheme(KEY, 'dark');
            expect(m.readThemePreference(KEY)).toBe('dark');
            m.initTheme(KEY, 'light');
            expect(m.readThemePreference(KEY)).toBe('light');

            // A page nothing was applied to: the class is all there is to read.
            root().classList.add('dark');
            expect(m.readThemePreference(KEY)).toBe('dark');
            localStorage.setItem(KEY, 'sepia');
            expect(m.readThemePreference(KEY)).toBe('dark');
            localStorage.setItem(KEY, 'light');
            expect(m.readThemePreference(KEY)).toBe('light');
        });

        it('says "system" where the browser cannot be asked for the scheme', () => {
            m.initTheme(KEY, 'system');
            expect(m.readThemePreference(KEY)).toBe('system');
        });

        it('does not write back to storage', () => {
            const setItem = vi.spyOn(Storage.prototype, 'setItem');
            localStorage.setItem(KEY, 'dark');
            setItem.mockClear();

            m.initTheme(KEY);

            expect(setItem).not.toHaveBeenCalled();
        });
    });

    describe('asThemeName', () => {
        it('keeps a name the list holds, trimmed', () => {
            expect(m.asThemeName(' noix ', ['graphite', 'noix'], 'graphite')).toBe('noix');
        });

        it('reads anything the list does not hold as the fallback', () => {
            expect(m.asThemeName('banana', ['graphite', 'noix'], 'graphite')).toBe('graphite');
            expect(m.asThemeName('Noix', ['graphite', 'noix'], 'graphite')).toBe('graphite');
            expect(m.asThemeName(null, ['graphite'], 'graphite')).toBe('graphite');
            expect(m.asThemeName(undefined, ['graphite'], 'graphite')).toBe('graphite');
            expect(m.asThemeName(42, ['graphite'], 'graphite')).toBe('graphite');
            expect(m.asThemeName('', ['graphite'], 'graphite')).toBe('graphite');
        });

        // An empty list is "I have no registry to check against", which is the only thing
        // this package can assume on its own. It is not "nothing is allowed": that would
        // pin every caller who has not passed a list to the fallback theme.
        it('accepts any non-blank name against an empty list', () => {
            expect(m.asThemeName('banana', [], 'graphite')).toBe('banana');
            expect(m.asThemeName('   ', [], 'graphite')).toBe('graphite');
        });
    });

    describe('applyThemeName', () => {
        it('replaces the theme instead of accumulating one', () => {
            m.applyThemeName('graphite', 'k.theme');
            m.applyThemeName('kingfisher', 'k.theme');
            expect(root().dataset.brixTheme).toBe('kingfisher');
            expect(localStorage.getItem('k.theme')).toBe('kingfisher');
        });

        it('writes the attribute the theme stylesheets are keyed on', () => {
            m.applyThemeName('noix', KEY);
            expect(root().getAttribute('data-brix-theme')).toBe('noix');
        });

        it('applies and persists the trimmed name', () => {
            m.applyThemeName('  noix ', KEY);
            expect(root().dataset.brixTheme).toBe('noix');
            expect(localStorage.getItem(KEY)).toBe('noix');
        });

        it('does nothing for a blank name, matching what initThemeName would read back', () => {
            m.applyThemeName('kingfisher', KEY);
            for (const blank of ['', '   ']) {
                m.applyThemeName(blank, KEY);
                expect(root().dataset.brixTheme).toBe('kingfisher');
                expect(localStorage.getItem(KEY)).toBe('kingfisher');
            }
        });

        it('writes no attribute and persists nothing for a blank name on a bare document', () => {
            m.applyThemeName('  ', KEY);
            expect(root().hasAttribute('data-brix-theme')).toBe(false);
            expect(localStorage.getItem(KEY)).toBeNull();
        });
    });

    describe('initThemeName', () => {
        it('applies the stored theme name', () => {
            localStorage.setItem(KEY, 'noix');
            m.initThemeName(KEY, 'graphite');
            expect(root().dataset.brixTheme).toBe('noix');
        });

        it('uses the fallback when nothing is stored', () => {
            m.initThemeName(KEY, 'graphite');
            expect(root().dataset.brixTheme).toBe('graphite');
        });

        it('applies the stored name trimmed, so the attribute matches a stylesheet', () => {
            localStorage.setItem(KEY, ' noix ');
            m.initThemeName(KEY, 'graphite');
            expect(root().getAttribute('data-brix-theme')).toBe('noix');
        });

        it('uses the fallback for an empty or blank stored value', () => {
            for (const blank of ['', '   ']) {
                localStorage.setItem(KEY, blank);
                m.initThemeName(KEY, 'graphite');
                expect(root().dataset.brixTheme).toBe('graphite');
            }
        });

        it('passes an unknown name through when it is told no names', () => {
            localStorage.setItem(KEY, 'banana');
            m.initThemeName(KEY, 'graphite');
            expect(root().dataset.brixTheme).toBe('banana');
        });

        // The failure this closes: `<html data-brix-theme="banana">` matches no stylesheet, so
        // all 71 roles are unbound at once and every utility built on them resolves to
        // nothing — a blank page, with nothing on the console. A stored name goes stale on
        // its own (a theme is renamed or dropped), so storage is not a trusted source.
        it('falls back for a stored name the application does not ship', () => {
            localStorage.setItem(KEY, 'banana');
            m.initThemeName(KEY, 'graphite', ['graphite', 'noix', 'kingfisher']);
            expect(root().dataset.brixTheme).toBe('graphite');
        });

        it('applies a stored name that is on the list, trimmed', () => {
            localStorage.setItem(KEY, '  noix ');
            m.initThemeName(KEY, 'graphite', ['graphite', 'noix']);
            expect(root().dataset.brixTheme).toBe('noix');
        });

        it('does not write the corrected name back to storage', () => {
            localStorage.setItem(KEY, 'banana');
            const setItem = vi.spyOn(Storage.prototype, 'setItem');
            m.initThemeName(KEY, 'graphite', ['graphite']);
            expect(setItem).not.toHaveBeenCalled();
            expect(localStorage.getItem(KEY)).toBe('banana');
        });

        it('does not write back to storage', () => {
            const setItem = vi.spyOn(Storage.prototype, 'setItem');
            m.initThemeName(KEY, 'graphite');
            expect(setItem).not.toHaveBeenCalled();
        });
    });

    describe('initAppearance', () => {
        it('applies theme, mode and both densities from one call', () => {
            localStorage.setItem('k.theme', 'kingfisher');
            localStorage.setItem('k.mode', 'dark');
            localStorage.setItem('k.tableDensity', 'compact');
            localStorage.setItem('k.pageDensity', 'dense');
            localStorage.setItem('k.controlSize', 'touch');
            m.initAppearance('k');
            const el = document.documentElement;
            expect(el.dataset.brixTheme).toBe('kingfisher');
            expect(el.classList.contains('dark')).toBe(true);
            expect(el.dataset.brixTableDensity).toBe('compact');
            expect(el.dataset.brixPageDensity).toBe('dense');
            expect(el.dataset.brixControlSize).toBe('touch');
        });

        it('puts the theme and the dark class on the same element', () => {
            localStorage.setItem('k.theme', 'kingfisher');
            localStorage.setItem('k.mode', 'dark');
            m.initAppearance('k');
            expect(root().matches("[data-brix-theme='kingfisher'].dark")).toBe(true);
        });

        it('binds the graphite reference theme for a first-time visitor', () => {
            m.initAppearance('k');
            expect(root().dataset.brixTheme).toBe('graphite');
            expect(isDark()).toBe(false);
            expect(root().hasAttribute('data-brix-table-density')).toBe(false);
            expect(root().hasAttribute('data-brix-page-density')).toBe(false);
            expect(root().hasAttribute('data-brix-control-size')).toBe(false);
        });

        it('lets an application name its own fallback theme', () => {
            m.initAppearance('k', 'noix');
            expect(root().dataset.brixTheme).toBe('noix');
        });

        it('holds a stored theme name to the list the application passes', () => {
            localStorage.setItem('k.theme', 'banana');
            m.initAppearance('k', 'graphite', ['graphite', 'noix', 'kingfisher']);
            expect(root().dataset.brixTheme).toBe('graphite');
        });

        it('does not write to storage', () => {
            const setItem = vi.spyOn(Storage.prototype, 'setItem');
            m.initAppearance('k');
            expect(setItem).not.toHaveBeenCalled();
        });
    });

    describe('hostile storage', () => {
        it('still applies the attribute when storage throws', () => {
            withBrokenLocalStorage(() => {
                expect(() => m.applyTableDensity('compact', 'k.tableDensity')).not.toThrow();
                expect(document.documentElement.dataset.brixTableDensity).toBe('compact');
            });
        });

        it('still applies every axis when a write throws', () => {
            withBrokenLocalStorage(() => {
                m.applyTheme('dark', KEY);
                m.applyPageDensity('dense', KEY);
                m.applyThemeName('noix', KEY);
                expect(isDark()).toBe(true);
                expect(root().dataset.brixPageDensity).toBe('dense');
                expect(root().dataset.brixTheme).toBe('noix');
            });
        });

        it('behaves as if nothing were stored when a read throws', () => {
            root().classList.add('dark');
            root().dataset.brixTableDensity = 'dense';
            root().dataset.brixPageDensity = 'dense';
            withBrokenLocalStorage(() => {
                expect(() => m.initAppearance('k')).not.toThrow();
                expect(root().dataset.brixTheme).toBe('graphite');
                expect(isDark()).toBe(false);
                expect(root().hasAttribute('data-brix-table-density')).toBe(false);
                expect(root().hasAttribute('data-brix-page-density')).toBe(false);
            });
        });

        it('restores the real localStorage after the helper, even when the body fails', () => {
            const real = window.localStorage;
            expect(() =>
                withBrokenLocalStorage(() => {
                    throw new Error('assertion failed inside');
                }),
            ).toThrow('assertion failed inside');
            expect(window.localStorage).toBe(real);
            localStorage.setItem(KEY, 'ok');
            expect(localStorage.getItem(KEY)).toBe('ok');
        });
    });

    describe('subscribeAppearance', () => {
        it('tells a listener about every kind of change', () => {
            const seen: string[] = [];
            m.subscribeAppearance(() => {
                // Reading the document inside the listener is the whole point: it is
                // called after the change has been applied.
                seen.push(
                    [
                        root().dataset.brixTheme ?? '-',
                        isDark() ? 'dark' : 'light',
                        root().dataset.brixTableDensity ?? '-',
                        root().dataset.brixPageDensity ?? '-',
                        root().dataset.brixControlSize ?? '-',
                    ].join(' '),
                );
            });

            m.applyThemeName('kingfisher', 'k.theme');
            m.applyTheme('dark', 'k.mode');
            m.applyTableDensity('compact', 'k.tableDensity');
            m.applyPageDensity('dense', 'k.pageDensity');
            m.applyControlSize('touch', 'k.controlSize');

            expect(seen).toEqual([
                'kingfisher light - - -',
                'kingfisher dark - - -',
                'kingfisher dark compact - -',
                'kingfisher dark compact dense -',
                'kingfisher dark compact dense touch',
            ]);
        });

        it('tells a listener when the OS flips its colour scheme under "system"', () => {
            const media = stubMatchMedia(false);
            const listener = vi.fn();
            m.applyTheme('system', KEY);
            m.subscribeAppearance(listener);

            media.dispatch(true);

            expect(listener).toHaveBeenCalledTimes(1);
            expect(isDark()).toBe(true);

            // Back off 'system', so the module drops its listener on the stub.
            m.applyTheme('light', KEY);
            expect(media.listenerCount()).toBe(0);
        });

        it('says nothing when a blank theme name is refused, because nothing changed', () => {
            const listener = vi.fn();
            m.subscribeAppearance(listener);

            m.applyThemeName('   ', 'k.theme');

            expect(listener).not.toHaveBeenCalled();
        });

        it('stops on unsubscribe, and unsubscribing twice is harmless', () => {
            const listener = vi.fn();
            const unsubscribe = m.subscribeAppearance(listener);

            m.applyTableDensity('compact', KEY);
            expect(listener).toHaveBeenCalledTimes(1);

            unsubscribe();
            m.applyTableDensity('dense', KEY);
            expect(listener).toHaveBeenCalledTimes(1);

            unsubscribe();
            m.applyTableDensity('normal', KEY);
            expect(listener).toHaveBeenCalledTimes(1);
        });

        it('serves several listeners, each once per change', () => {
            const first = vi.fn();
            const second = vi.fn();
            m.subscribeAppearance(first);
            m.subscribeAppearance(second);

            m.applyTableDensity('compact', KEY);

            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(1);
        });

        // A listener is a consumer's code; it must not be able to take the others down
        // with it, nor to make an apply that has already happened look like a failure.
        it('contains a listener that throws', () => {
            const after = vi.fn();
            m.subscribeAppearance(() => {
                throw new Error('listener exploded');
            });
            m.subscribeAppearance(after);

            expect(() => m.applyTableDensity('dense', KEY)).not.toThrow();
            expect(after).toHaveBeenCalledTimes(1);
            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(localStorage.getItem(KEY)).toBe('dense');
        });

        it('lets a listener unsubscribe itself while being called', () => {
            const listener = vi.fn(() => unsubscribe());
            const unsubscribe = m.subscribeAppearance(listener);

            m.applyTableDensity('compact', KEY);
            m.applyTableDensity('dense', KEY);

            expect(listener).toHaveBeenCalledTimes(1);
        });

        // The init functions apply what was stored at boot, before anything is mounted;
        // there is nothing to tell and no one to tell it to.
        it('stays quiet for the init functions', () => {
            localStorage.setItem('k.theme', 'kingfisher');
            localStorage.setItem('k.tableDensity', 'compact');
            const listener = vi.fn();
            m.subscribeAppearance(listener);

            m.initAppearance('k');

            expect(listener).not.toHaveBeenCalled();
            expect(root().dataset.brixTheme).toBe('kingfisher');
        });
    });

    describe('the storage in force', () => {
        /** A `Map`-backed storage that records what it was asked. */
        function mapStorage() {
            const map = new Map<string, string>();
            return {
                map,
                read: vi.fn((key: string) => map.get(key) ?? null),
                write: vi.fn((key: string, value: string) => {
                    map.set(key, value);
                }),
            };
        }

        /** A fresh page load: a new copy of core, which remembers nothing, given `storage`. */
        async function freshLoad(storage: Parameters<Appearance['setAppearanceStorage']>[0]) {
            vi.resetModules();
            m = await import('../index');
            m.setAppearanceStorage(storage);
        }

        // Invariant 6, pinned before anything changed: with no storage given, the four keys
        // are written to and read from localStorage under exactly these names.
        it('keeps localStorage and the four keys without a storage', () => {
            m.applyThemeName('noix', 'k.theme');
            m.applyTheme('dark', 'k.mode');
            m.applyTableDensity('dense', 'k.tableDensity');
            m.applyPageDensity('compact', 'k.pageDensity');
            expect(localStorage.getItem('k.theme')).toBe('noix');
            expect(localStorage.getItem('k.mode')).toBe('dark');
            expect(localStorage.getItem('k.tableDensity')).toBe('dense');
            expect(localStorage.getItem('k.pageDensity')).toBe('compact');

            resetDocument();
            localStorage.setItem('k.theme', 'kingfisher');
            localStorage.setItem('k.mode', 'dark');
            localStorage.setItem('k.tableDensity', 'compact');
            localStorage.setItem('k.pageDensity', 'dense');
            m.initAppearance('k');
            expect(root().dataset.brixTheme).toBe('kingfisher');
            expect(isDark()).toBe(true);
            expect(root().dataset.brixTableDensity).toBe('compact');
            expect(root().dataset.brixPageDensity).toBe('dense');
        });

        it('reads and writes through a storage it is given', async () => {
            const storage = mapStorage();
            m.setAppearanceStorage(storage);

            m.applyTheme('dark', 'k.mode');
            expect(storage.map.get('k.mode')).toBe('dark');
            expect(localStorage.getItem('k.mode')).toBeNull();

            // Light on the document, so only a read that is applied can make it dark again.
            m.applyTheme('light', 'k.mode');
            expect(isDark()).toBe(false);

            // A fresh page load: nothing written yet in it, so the storage answers.
            await freshLoad(storage);
            storage.map.set('k.mode', 'dark');
            m.initTheme('k.mode');
            expect(storage.read).toHaveBeenCalledWith('k.mode');
            expect(isDark()).toBe(true);
        });

        it('sends every apply and init through it', async () => {
            const storage = mapStorage();
            m.setAppearanceStorage(storage);

            m.applyThemeName('noix', 'k.theme');
            m.applyTableDensity('dense', 'k.tableDensity');
            m.applyPageDensity('compact', 'k.pageDensity');
            m.applyControlSize('touch', 'k.controlSize');
            expect([...storage.map.keys()].sort()).toEqual([
                'k.controlSize',
                'k.pageDensity',
                'k.tableDensity',
                'k.theme',
            ]);

            // A fresh page load: nothing written in it yet, so every key is asked for.
            resetDocument();
            await freshLoad(storage);
            m.initAppearance('k');
            expect(storage.read.mock.calls.map(([key]) => key)).toEqual([
                'k.theme',
                'k.mode',
                'k.tableDensity',
                'k.pageDensity',
                'k.controlSize',
            ]);
            expect(root().dataset.brixTheme).toBe('noix');
            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(root().dataset.brixControlSize).toBe('touch');
        });

        it('reads a key back through the storage in force', () => {
            localStorage.setItem('k.mode', 'system');
            expect(m.readAppearance('k.mode')).toBe('system');

            const storage = mapStorage();
            storage.map.set('k.mode', 'dark');
            m.setAppearanceStorage(storage);
            expect(m.readAppearance('k.mode')).toBe('dark');

            m.setAppearanceStorage({
                read: () => {
                    throw new Error('blocked');
                },
                write: () => {},
            });
            expect(m.readAppearance('k.mode')).toBeNull();
        });

        // Fails if: a storage whose read lags its write (a server snapshot read back, a write
        // posted to a server) answers the old value after a pick, which made the picker check
        // Light on a dark page. Core answers with what it last wrote in this page load.
        it('answers with what was last written, whatever a lagging storage reads', () => {
            const snapshot: Record<string, string> = { 'k.mode': 'light' };
            const write = vi.fn(() => Promise.resolve());
            m.setAppearanceStorage({ read: (key) => snapshot[key] ?? null, write });

            m.applyTheme('system', 'k.mode');
            expect(write).toHaveBeenCalledWith('k.mode', 'system');
            expect(m.readAppearance('k.mode')).toBe('system');

            resetDocument();
            m.initTheme('k.mode');
            expect(m.readAppearance('k.mode')).toBe('system');
            // Keys not written in this page load still come from the storage.
            snapshot['k.theme'] = 'noix';
            expect(m.readAppearance('k.theme')).toBe('noix');
        });

        it('remembers a write that failed, for the page load', () => {
            m.setAppearanceStorage({
                read: () => 'light',
                write: () => {
                    throw new Error('offline');
                },
            });
            m.applyTheme('dark', 'k.mode');
            expect(m.readAppearance('k.mode')).toBe('dark');
        });

        it('forgets what it wrote when another storage is set', () => {
            m.setAppearanceStorage(mapStorage());
            m.applyTheme('dark', 'k.mode');

            const next = mapStorage();
            next.map.set('k.mode', 'light');
            m.setAppearanceStorage(next);
            expect(m.readAppearance('k.mode')).toBe('light');
        });

        // localStorage reads back what it was given, so it is asked every time, as today: a page
        // (or a suite) that clears it sees it cleared.
        it('asks localStorage every time', () => {
            m.applyTheme('dark', 'k.mode');
            localStorage.clear();
            expect(m.readAppearance('k.mode')).toBeNull();
        });

        // Fails if: localStorage refuses a write (its quota is full of other data) while it still
        // reads the older value, and the picker checks that old mode on a page drawn in the new one.
        it('remembers a localStorage write that failed, for the page load', () => {
            localStorage.setItem('k.mode', 'light');
            const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new DOMException('full', 'QuotaExceededError');
            });
            m.applyTheme('dark', 'k.mode');
            expect(isDark()).toBe(true);
            expect(localStorage.getItem('k.mode')).toBe('light');
            expect(m.readAppearance('k.mode')).toBe('dark');

            // A write that succeeds again hands the key back to localStorage.
            setItem.mockRestore();
            m.applyTheme('system', 'k.mode');
            localStorage.clear();
            expect(m.readAppearance('k.mode')).toBeNull();
        });

        // Fails if: a setup that runs again (a component body, a re-run plugin install) and sets
        // the storage already in force forgets the writes, and a lagging storage answers again.
        it('keeps what it wrote when the same storage is set again', () => {
            const lagging = { read: () => 'light', write: () => Promise.resolve() };
            m.setAppearanceStorage(lagging);
            m.applyTheme('dark', 'k.mode');
            m.setAppearanceStorage(lagging);
            expect(m.readAppearance('k.mode')).toBe('dark');

            // The default, set again by null or not, is the same storage too.
            const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new DOMException('full', 'QuotaExceededError');
            });
            m.setAppearanceStorage(null);
            m.applyTheme('dark', 'j.mode');
            m.setAppearanceStorage(null);
            expect(m.readAppearance('j.mode')).toBe('dark');
            setItem.mockRestore();
        });

        it('restores localStorage with null', () => {
            m.setAppearanceStorage(mapStorage());
            m.setAppearanceStorage(null);

            m.applyTheme('dark', 'k.mode');
            expect(localStorage.getItem('k.mode')).toBe('dark');
        });

        it('swallows a rejected write', async () => {
            const unhandled = vi.fn();
            process.on('unhandledRejection', unhandled);
            try {
                m.setAppearanceStorage({
                    read: () => null,
                    write: () => Promise.reject(new Error('offline')),
                });

                m.applyTheme('dark', 'k.mode');
                await new Promise((resolve) => setTimeout(resolve, 0));

                expect(isDark()).toBe(true);
                expect(unhandled).not.toHaveBeenCalled();
            } finally {
                process.off('unhandledRejection', unhandled);
            }
        });

        it('treats a throwing storage like a blocked one', async () => {
            const blocked = {
                read: () => {
                    throw new Error('blocked');
                },
                write: () => {
                    throw new Error('blocked');
                },
            };
            m.setAppearanceStorage(blocked);

            expect(() => m.applyTheme('dark', 'k.mode')).not.toThrow();
            expect(isDark()).toBe(true);
            // A fresh page load, which remembers nothing of the last one.
            await freshLoad(blocked);
            expect(() => m.initAppearance('k', 'noix')).not.toThrow();
            expect(root().dataset.brixTheme).toBe('noix');
            expect(isDark()).toBe(false);
        });
    });

    describe('the default mode', () => {
        it('takes a default mode', () => {
            m.initTheme('k.mode', 'dark');
            expect(isDark()).toBe(true);
        });

        it('applies the default mode over an unknown stored value', () => {
            localStorage.setItem('k.mode', 'dusk');
            m.initTheme('k.mode', 'dark');
            expect(isDark()).toBe(true);
        });

        it('keeps a stored mode over the default', () => {
            localStorage.setItem('k.mode', 'light');
            m.initTheme('k.mode', 'dark');
            expect(isDark()).toBe(false);
        });

        it('keeps light as the default mode without one', () => {
            root().classList.add('dark');
            m.initTheme('k.mode');
            expect(isDark()).toBe(false);
        });

        it('initAppearance takes defaultMode', () => {
            m.initAppearance('k', 'graphite', [], { defaultMode: 'dark' });
            expect(isDark()).toBe(true);
            expect(root().dataset.brixTheme).toBe('graphite');
        });
    });

    describe('cookieStorage', () => {
        /** Records every assignment to `document.cookie` while still setting it. */
        function spyCookie() {
            const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')!;
            const written: string[] = [];
            vi.spyOn(Document.prototype, 'cookie', 'set').mockImplementation(function (
                this: Document,
                value: string,
            ) {
                written.push(value);
                descriptor.set!.call(this, value);
            });
            return written;
        }

        afterEach(() => {
            for (const pair of document.cookie.split('; ')) {
                const name = pair.split('=')[0];
                if (name) document.cookie = `${name}=; Path=/; Max-Age=0`;
            }
        });

        it('writes a cookie with the defaults', () => {
            const written = spyCookie();
            m.cookieStorage().write('k.mode', 'dark');
            expect(written).toEqual(['k.mode=dark; Path=/; Max-Age=31536000; SameSite=Lax']);
        });

        it('adds the domain and Secure', () => {
            const written = spyCookie();
            m.cookieStorage({
                domain: 'workshop.example',
                path: '/app',
                maxAge: 60,
                sameSite: 'strict',
                secure: true,
            }).write('k.mode', 'dark');
            expect(written).toEqual([
                'k.mode=dark; Path=/app; Domain=workshop.example; Max-Age=60; SameSite=Strict; Secure',
            ]);
        });

        it('is Secure by default on an https page', () => {
            const written = spyCookie();
            vi.stubGlobal('location', { protocol: 'https:' });
            m.cookieStorage().write('k.mode', 'dark');
            expect(written[0]).toMatch(/; Secure$/);
        });

        // Fails if: a `;` in the path or the domain adds attributes of its own to the cookie.
        it('keeps a path or a domain to one attribute each', () => {
            const written = spyCookie();
            m.cookieStorage({
                path: '/app; Max-Age=0',
                domain: 'workshop.example; Secure',
            }).write('k.mode', 'dark');
            expect(written).toEqual([
                'k.mode=dark; Path=/app; Domain=workshop.example; Max-Age=31536000; SameSite=Lax',
            ]);
        });

        it('encodes names and values', () => {
            const written = spyCookie();
            m.cookieStorage().write('my app.theme', 'a;b=c');
            expect(written[0]).toMatch(/^my%20app\.theme=a%3Bb%3Dc; /);
        });

        it('reads a cookie back', () => {
            const storage = m.cookieStorage();
            storage.write('my app.theme', 'a;b=c');
            storage.write('k.mode', 'dark');
            expect(storage.read('my app.theme')).toBe('a;b=c');
            expect(storage.read('k.mode')).toBe('dark');
            expect(storage.read('k.theme')).toBeNull();
        });

        it('serves as the storage in force', () => {
            m.setAppearanceStorage(m.cookieStorage());
            m.applyTheme('dark', 'k.mode');
            expect(document.cookie).toContain('k.mode=dark');
            expect(localStorage.getItem('k.mode')).toBeNull();

            resetDocument();
            m.initTheme('k.mode');
            expect(isDark()).toBe(true);
        });
    });
});
