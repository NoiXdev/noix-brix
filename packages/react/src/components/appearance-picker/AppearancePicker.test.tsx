import { createHash } from 'node:crypto';
import { StrictMode, createRef } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import {
    applyPageDensity,
    applyTableDensity,
    applyTheme,
    applyThemeName,
    initAppearance,
    setAppearanceStorage,
} from '@noix-dev/brix-core';
import { compile } from 'tailwindcss';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { AppearancePicker } from './AppearancePicker';

const THEMES = ['graphite', 'kingfisher'];
const root = () => document.documentElement;

/** Everything the component reads at setup and writes on a pick, back to nothing. */
function clearAppearance(): void {
    delete root().dataset.brixTheme;
    delete root().dataset.brixTableDensity;
    delete root().dataset.brixPageDensity;
    root().classList.remove('dark');
    localStorage.clear();
}

/**
 * jsdom has no `matchMedia`, which core's 'system' branch needs to resolve a colour.
 * This stand-in behaves like a real `MediaQueryList` where it matters: a listener is
 * registered and really removed again.
 */
function stubMatchMedia(matches: boolean) {
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const mql = {
        matches,
        media: '(prefers-color-scheme: dark)',
        addEventListener: (type: string, listener: (event: MediaQueryListEvent) => void) => {
            if (type === 'change') listeners.add(listener);
        },
        removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
            listeners.delete(listener);
        },
    };
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => mql as unknown as MediaQueryList),
    );

    return {
        /** The OS flips its colour scheme. */
        dispatch(next: boolean) {
            mql.matches = next;
            for (const listener of [...listeners])
                listener({ matches: next } as MediaQueryListEvent);
        },
        listenerCount: () => listeners.size,
    };
}

type Props = Partial<React.ComponentProps<typeof AppearancePicker>>;

function mountPicker(props: Props = {}) {
    return render(<AppearancePicker themes={THEMES} storagePrefix="k" {...props} />);
}

const byId = (scope: ParentNode, id: string): HTMLElement =>
    scope.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

const click = (scope: ParentNode, id: string) => fireEvent.click(byId(scope, id));

/** Opens the popover and returns the render, attached so that focus is real. */
function mountOpen(props: Props = {}) {
    const picker = mountPicker({ layout: 'popover', ...props });
    click(picker.container, 'appearance-trigger');

    return picker;
}

const checked = (scope: ParentNode, group: string): string[] =>
    [...scope.querySelectorAll(`[data-testid^="appearance-${group}-"]`)]
        .filter((option) => option.getAttribute('aria-checked') === 'true')
        .map((option) => option.getAttribute('data-testid')!);

const pointerDown = (target: Element) =>
    fireEvent(target, new MouseEvent('pointerdown', { bubbles: true }));

// Several tests focus real elements. `render` attaches to the document, so without this each of
// them would leave its tree there and `document.activeElement` would carry over into the next
// test — which is exactly the kind of leak the focus assertions below would read as a pass.
afterEach(cleanup);

beforeEach(clearAppearance);
afterEach(() => {
    vi.unstubAllGlobals();
    setAppearanceStorage(null);
    clearAppearance();
});

describe('AppearancePicker', () => {
    // The test this component was written against.
    it('applies and persists each choice', () => {
        const { container } = render(
            <AppearancePicker themes={['graphite', 'kingfisher']} storagePrefix="k" />,
        );
        click(container, 'appearance-density-compact');
        expect(document.documentElement.dataset.brixTableDensity).toBe('compact');
        expect(localStorage.getItem('k.tableDensity')).toBe('compact');
    });

    describe('the four table density steps', () => {
        const ids = (scope: ParentNode, group: string) =>
            [...scope.querySelectorAll(`[data-testid^="appearance-${group}-"]`)].map((option) =>
                option.getAttribute('data-testid'),
            );

        it('offers the table steps roomiest first, and the page axis its three', () => {
            const { container } = mountPicker();

            expect(ids(container, 'density')).toEqual([
                'appearance-density-comfortable',
                'appearance-density-normal',
                'appearance-density-compact',
                'appearance-density-dense',
            ]);
            expect(ids(container, 'page-density')).toEqual([
                'appearance-page-density-normal',
                'appearance-page-density-compact',
                'appearance-page-density-dense',
            ]);
            expect(byId(container, 'appearance-density-comfortable').textContent).toBe(
                'Comfortable',
            );
        });

        it('offers the four in the popover layout as well', () => {
            mountOpen();

            expect(ids(document, 'density')).toEqual([
                'appearance-density-comfortable',
                'appearance-density-normal',
                'appearance-density-compact',
                'appearance-density-dense',
            ]);
        });

        it('writes comfortable on the document root and remembers it', () => {
            const { container } = mountPicker();
            click(container, 'appearance-density-comfortable');

            expect(root().getAttribute('data-brix-table-density')).toBe('comfortable');
            expect(localStorage.getItem('k.tableDensity')).toBe('comfortable');
            expect(checked(container, 'density')).toEqual(['appearance-density-comfortable']);
        });

        it('shows a comfortable already in force', () => {
            root().dataset.brixTableDensity = 'comfortable';
            const { container } = mountPicker();

            expect(checked(container, 'density')).toEqual(['appearance-density-comfortable']);
        });

        it('names the step from the label contract', () => {
            const { container } = render(
                <UiLabelsProvider labels={{ appearanceDensityComfortable: 'Roomy' }}>
                    <AppearancePicker themes={THEMES} storagePrefix="k" />
                </UiLabelsProvider>,
            );

            expect(byId(container, 'appearance-density-comfortable').textContent).toBe('Roomy');
        });
    });

    describe('writing through core', () => {
        it('writes the theme NAME under <prefix>.theme, and the attribute', () => {
            const { container } = mountPicker();
            click(container, 'appearance-theme-kingfisher');

            expect(root().dataset.brixTheme).toBe('kingfisher');
            expect(localStorage.getItem('k.theme')).toBe('kingfisher');
        });

        // The keys cross over: the light/dark preference is `.mode`, never `.theme`.
        it('writes the colour MODE under <prefix>.mode, and leaves .theme alone', () => {
            const { container } = mountPicker();
            click(container, 'appearance-mode-dark');

            expect(root().classList.contains('dark')).toBe(true);
            expect(localStorage.getItem('k.mode')).toBe('dark');
            expect(localStorage.getItem('k.theme')).toBeNull();
            expect(root().dataset.brixTheme).toBeUndefined();
        });

        it('stores "system" itself, not the colour it resolves to', () => {
            const os = stubMatchMedia(true);
            const { container } = mountPicker();
            click(container, 'appearance-mode-system');

            expect(localStorage.getItem('k.mode')).toBe('system');
            expect(root().classList.contains('dark')).toBe(true);

            act(() => os.dispatch(false));
            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('system');

            // Core keeps its OS-scheme listener at module level, where `clearAppearance`
            // cannot reach it. Leaving it attached to a stub that dies with this test
            // would hand the next test that picks 'system' a dead `matches` to read, so
            // this test puts it back by coming off 'system' the way a person would.
            click(container, 'appearance-mode-light');
            expect(os.listenerCount()).toBe(0);
            expect(localStorage.getItem('k.mode')).toBe('light');
        });

        it('writes the page axis under <prefix>.pageDensity, separate from the table axis', () => {
            const { container } = mountPicker();
            click(container, 'appearance-page-density-dense');

            expect(root().dataset.brixPageDensity).toBe('dense');
            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.getItem('k.pageDensity')).toBe('dense');
            expect(localStorage.getItem('k.tableDensity')).toBeNull();
        });

        it('leaves no attribute behind for "normal", which every density rule is keyed off', () => {
            const { container } = mountPicker();
            click(container, 'appearance-density-dense');
            expect(root().dataset.brixTableDensity).toBe('dense');

            click(container, 'appearance-density-normal');
            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.getItem('k.tableDensity')).toBe('normal');
        });

        it('derives the storage keys from the prefix it was given', () => {
            const { container } = mountPicker({ storagePrefix: 'brix' });
            click(container, 'appearance-density-compact');

            expect(localStorage.getItem('brix.tableDensity')).toBe('compact');
            expect(localStorage.getItem('k.tableDensity')).toBeNull();
        });

        // The picker writes the key and `initAppearance` reads it at the next boot; the other
        // tests seed or read storage directly, so none of them would notice the two drifting.
        it('stores a table density where initAppearance reads it back on the next load', () => {
            const picker = mountPicker();
            click(picker.container, 'appearance-density-compact');
            picker.unmount();
            delete root().dataset.brixTableDensity;

            initAppearance('k');

            expect(root().dataset.brixTableDensity).toBe('compact');
        });

        it('applies the pick even when storage refuses to be written', () => {
            const real = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
            Object.defineProperty(window, 'localStorage', {
                configurable: true,
                value: {
                    getItem() {
                        throw new Error('storage disabled');
                    },
                    setItem() {
                        throw new Error('storage disabled');
                    },
                },
            });
            try {
                const { container } = mountPicker();
                click(container, 'appearance-density-compact');
                expect(root().dataset.brixTableDensity).toBe('compact');
            } finally {
                Object.defineProperty(window, 'localStorage', real);
            }
        });
    });

    describe('the state it opens on', () => {
        it('shows what the document already has applied', () => {
            root().dataset.brixTheme = 'kingfisher';
            root().dataset.brixTableDensity = 'dense';
            root().dataset.brixPageDensity = 'compact';
            root().classList.add('dark');
            localStorage.setItem('k.mode', 'dark');

            const { container } = mountPicker();

            expect(checked(container, 'theme')).toEqual(['appearance-theme-kingfisher']);
            expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);
            expect(checked(container, 'density')).toEqual(['appearance-density-dense']);
            expect(checked(container, 'page-density')).toEqual(['appearance-page-density-compact']);
        });

        it('shows "system" when that is the stored preference, whatever colour it resolved to', () => {
            localStorage.setItem('k.mode', 'system');

            expect(checked(mountPicker().container, 'mode')).toEqual(['appearance-mode-system']);
        });

        // Fails if: a page that follows the system by its default mode, with nothing stored, shows
        // the colour the system resolved to, which reads as a choice pinned to it.
        it.each([false, true])('shows "system" while a default follows it (dark: %s)', (dark) => {
            const os = stubMatchMedia(dark);
            initAppearance('k', 'graphite', THEMES, { defaultMode: 'system' });
            expect(checked(mountPicker().container, 'mode')).toEqual(['appearance-mode-system']);
            cleanup();

            initAppearance('k', 'graphite', THEMES, { defaultMode: 'light' });
            expect(os.listenerCount()).toBe(0);
            expect(checked(mountPicker().container, 'mode')).toEqual(['appearance-mode-light']);
        });

        // Nothing stored: the `dark` class is what is in force, and showing it is honest
        // where showing 'system' would not be.
        it('falls back to the mode the dark class says, not to a default', () => {
            const first = mountPicker();
            expect(checked(first.container, 'mode')).toEqual(['appearance-mode-light']);
            first.unmount();

            root().classList.add('dark');
            expect(checked(mountPicker().container, 'mode')).toEqual(['appearance-mode-dark']);
        });

        it('ignores an unrecognised stored mode', () => {
            localStorage.setItem('k.mode', 'sepia');
            root().classList.add('dark');

            expect(checked(mountPicker().container, 'mode')).toEqual(['appearance-mode-dark']);
        });

        it('falls back to the stored theme name when the document has none applied', () => {
            localStorage.setItem('k.theme', 'kingfisher');

            expect(checked(mountPicker().container, 'theme')).toEqual([
                'appearance-theme-kingfisher',
            ]);
        });

        it('falls back to the first theme on offer when nothing is applied or stored', () => {
            expect(checked(mountPicker().container, 'theme')).toEqual([
                'appearance-theme-graphite',
            ]);
        });

        // It shows what is in force, which can be a theme this picker does not list.
        it('checks nothing when the applied theme is not on offer, and writes nothing', () => {
            root().dataset.brixTheme = 'noix';

            const { container } = mountPicker();

            expect(checked(container, 'theme')).toEqual([]);
            expect(root().dataset.brixTheme).toBe('noix');
            expect(localStorage.getItem('k.theme')).toBeNull();
        });

        it('reads the live state without writing anything to storage', () => {
            root().dataset.brixTableDensity = 'compact';
            mountPicker();

            expect(localStorage.length).toBe(0);
        });

        // `useSyncExternalStore` reads the snapshot more than once per render and refuses one
        // that differs between two reads of an unchanged store. React says so on the console,
        // which is where a fresh object per read would show up.
        it('hands React a stable snapshot: nothing is logged while it mounts and re-renders', () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { rerender } = mountPicker();
            rerender(<AppearancePicker themes={THEMES} storagePrefix="k" />);
            rerender(<AppearancePicker themes={THEMES} storagePrefix="k" layout="popover" />);

            expect(error).not.toHaveBeenCalled();
            error.mockRestore();
        });

        // The prefix names the keys the state is read from, so a mounted picker handed another
        // one shows what is stored under the new keys rather than keeping the old reading.
        it('re-reads the state from the new keys when storagePrefix changes', () => {
            localStorage.setItem('k.mode', 'system');
            localStorage.setItem('other.mode', 'dark');
            localStorage.setItem('other.theme', 'kingfisher');

            const { container, rerender } = mountPicker();
            expect(checked(container, 'mode')).toEqual(['appearance-mode-system']);
            expect(checked(container, 'theme')).toEqual(['appearance-theme-graphite']);

            rerender(<AppearancePicker themes={THEMES} storagePrefix="other" />);
            expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);
            expect(checked(container, 'theme')).toEqual(['appearance-theme-kingfisher']);
        });
    });

    // The popover layout holds its root for the outside-press test; a consumer's ref has to
    // reach that same element on both layouts rather than one ref replacing the other.
    describe('a consumer ref', () => {
        it.each(['rows', 'popover'] as const)(
            'receives the root element on the %s layout',
            (layout) => {
                const ref = createRef<HTMLDivElement>();
                const { container } = mountPicker({ layout, ref });

                expect(ref.current).not.toBeNull();
                expect(ref.current).toBe(
                    container.querySelector('[data-slot="appearance-picker"]'),
                );
            },
        );

        it('leaves the popover its own hold on the root: a press inside keeps it open', () => {
            const ref = createRef<HTMLDivElement>();
            const { container } = mountOpen({ ref });
            pointerDown(byId(container, 'appearance-panel'));
            expect(byId(container, 'appearance-panel')).not.toBeNull();

            pointerDown(document.body);
            expect(byId(container, 'appearance-panel')).toBeNull();
        });
    });

    // Core announces every change it applies, and a mounted picker follows it. This is
    // the deployment the two layouts exist for: a popover in the application chrome and a
    // rows card on a settings page, neither of which remounts in a single-page
    // application when the other one writes.
    describe('two pickers on one page', () => {
        const pair = () =>
            render(
                <>
                    <AppearancePicker themes={THEMES} storagePrefix="k" />
                    <AppearancePicker themes={THEMES} storagePrefix="k" layout="popover" />
                </>,
            );

        it('follows a change the other one applied', () => {
            const { container } = pair();
            // Open the panel, so the popover instance is showing its groups too.
            click(container, 'appearance-trigger');
            const rows = container.querySelector<HTMLElement>('[data-layout="rows"]')!;
            const panel = byId(container, 'appearance-panel');

            click(rows, 'appearance-density-dense');

            expect(byId(panel, 'appearance-density-dense').getAttribute('aria-checked')).toBe(
                'true',
            );
            expect(byId(panel, 'appearance-density-normal').getAttribute('aria-checked')).toBe(
                'false',
            );

            click(rows, 'appearance-mode-dark');

            expect(byId(panel, 'appearance-mode-dark').getAttribute('aria-checked')).toBe('true');

            click(rows, 'appearance-theme-kingfisher');

            expect(byId(panel, 'appearance-theme-kingfisher').getAttribute('aria-checked')).toBe(
                'true',
            );
            expect(byId(container, 'appearance-trigger').textContent).toBe('Kingfisher');
        });

        it('follows a change applied by something that is not a picker at all', () => {
            const { container } = mountPicker();

            act(() => {
                applyTableDensity('compact', 'k.tableDensity');
                applyThemeName('kingfisher', 'k.theme');
            });

            expect(checked(container, 'density')).toEqual(['appearance-density-compact']);
            expect(checked(container, 'theme')).toEqual(['appearance-theme-kingfisher']);
        });

        // Honest about its reach: this is a smoke test. A picker that forgot to
        // unsubscribe would keep re-reading into state nobody renders, which raises
        // nothing and shows nothing — so what is asserted here is only that a change
        // after unmount still applies and goes through quietly. The unsubscribe itself is
        // pinned where it is observable, in core's suite ('stops on unsubscribe').
        it('stays quiet about a change that arrives after it is unmounted', () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const picker = mountPicker();
            picker.unmount();

            applyTableDensity('dense', 'k.tableDensity');

            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(error).not.toHaveBeenCalled();
            error.mockRestore();
        });
    });

    // Review Focus 4: an appearance changed somewhere else. Each case below fails on the
    // implementation that keeps the picker's own copy of the state and reads the document once.
    describe('an appearance changed somewhere else', () => {
        it('shows a pick made in a second picker at once, in both directions', () => {
            const a = mountPicker({ layout: 'rows' });
            const b = mountPicker({ layout: 'rows' });
            const first = a.container;
            const second = b.container;

            click(second, 'appearance-page-density-compact');
            expect(checked(first, 'page-density')).toEqual(['appearance-page-density-compact']);

            click(first, 'appearance-mode-dark');
            expect(checked(second, 'mode')).toEqual(['appearance-mode-dark']);
        });

        it('shows every apply* call made from code, without a remount', () => {
            const { container } = mountPicker();
            expect(checked(container, 'theme')).toEqual(['appearance-theme-graphite']);

            act(() => applyThemeName('kingfisher', 'k.theme'));
            expect(checked(container, 'theme')).toEqual(['appearance-theme-kingfisher']);

            act(() => applyTheme('dark', 'k.mode'));
            expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);

            act(() => applyTableDensity('dense', 'k.tableDensity'));
            expect(checked(container, 'density')).toEqual(['appearance-density-dense']);

            act(() => applyPageDensity('compact', 'k.pageDensity'));
            expect(checked(container, 'page-density')).toEqual(['appearance-page-density-compact']);

            // And back to the defaults, which is an attribute leaving the document.
            act(() => applyTableDensity('normal', 'k.tableDensity'));
            expect(checked(container, 'density')).toEqual(['appearance-density-normal']);
        });

        it('lets go of the subscription when it unmounts, so a later apply* reaches nobody', () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { unmount } = mountPicker();
            unmount();

            expect(() => applyThemeName('kingfisher', 'k.theme')).not.toThrow();
            expect(error).not.toHaveBeenCalled();
            error.mockRestore();
        });

        // Invariant 5. The observer records every write to the attribute, so a picker that wrote
        // `normal` and then removed it again would still be caught: only a clean delete passes.
        it.each([
            ['table', 'data-brix-table-density', 'appearance-density'],
            ['page', 'data-brix-page-density', 'appearance-page-density'],
        ])(
            'choosing normal on the %s axis deletes the attribute and never writes it',
            (_axis, attribute, group) => {
                const { container } = mountPicker();
                const writes: (string | null)[] = [];
                const observer = new MutationObserver(() => {});
                observer.observe(root(), {
                    attributes: true,
                    attributeFilter: [attribute],
                    attributeOldValue: true,
                });

                click(container, `${group}-dense`);
                click(container, `${group}-normal`);
                for (const record of observer.takeRecords()) writes.push(record.oldValue);
                observer.disconnect();

                expect(root().hasAttribute(attribute)).toBe(false);
                expect(writes).toEqual([null, 'dense']);
                expect(writes).not.toContain('normal');
            },
        );

        // Invariant 6. The theme NAME goes under `.theme`, the MODE under `.mode`, and neither
        // value ever lands in the other's place.
        it('puts the theme name and the mode under their own keys, and each in its own place', () => {
            const { container } = mountPicker();
            click(container, 'appearance-theme-kingfisher');
            click(container, 'appearance-mode-dark');

            expect(localStorage.getItem('k.theme')).toBe('kingfisher');
            expect(localStorage.getItem('k.mode')).toBe('dark');
            expect(root().dataset.brixTheme).toBe('kingfisher');
            expect(root().classList.contains('dark')).toBe(true);
            expect(localStorage.length).toBe(2);
        });
    });

    describe('the themes it is given', () => {
        // A radiogroup owning no radio is an ARIA violation, and a row whose heading
        // explains an empty box is worse than no row.
        it('leaves the theme group out when nothing is left to offer', () => {
            for (const themes of [[], ['', '   ']]) {
                const picker = mountPicker({ themes });

                expect(
                    [...picker.container.querySelectorAll('[role="radiogroup"]')].map((group) =>
                        group.getAttribute('aria-label'),
                    ),
                ).toEqual(['Mode', 'Table density', 'Page density']);
                expect(byId(picker.container, 'appearance-theme')).toBeNull();
                expect(
                    [...picker.container.querySelectorAll('p')].map((line) => line.textContent),
                ).not.toContain('The colour palette used across the whole application.');
                picker.unmount();
            }
        });

        it('names the panel on the trigger when there is no theme to name', () => {
            const trigger = byId(
                mountPicker({ themes: [], layout: 'popover' }).container,
                'appearance-trigger',
            );

            // Not "Appearance settings: " with a stranded colon, and no aria-label at
            // all, so the accessible name is the visible word.
            expect(trigger.textContent).toBe('Appearance');
            expect(trigger.getAttribute('aria-label')).toBeNull();
        });

        it('trims the names, drops the blanks and offers each one once', () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { container } = mountPicker({
                themes: ['graphite', '  ', 'graphite', ' kingfisher '],
            });

            expect(
                [...container.querySelectorAll('[data-testid^="appearance-theme-"]')].map(
                    (option) => option.getAttribute('data-testid'),
                ),
            ).toEqual(['appearance-theme-graphite', 'appearance-theme-kingfisher']);
            // A repeated name would be a repeated `data-testid` and a duplicate key.
            expect(error).not.toHaveBeenCalled();
            error.mockRestore();
        });
    });

    describe('labels and theme names', () => {
        it('takes every word from the label contract', () => {
            const { container } = render(
                <UiLabelsProvider
                    labels={{
                        appearanceTheme: 'Farbthema',
                        appearanceTableDensityText: 'Wie viel Platz eine Tabellenzeile einnimmt.',
                        appearanceDensityCompact: 'Kompakt',
                    }}
                >
                    <AppearancePicker themes={THEMES} storagePrefix="k" />
                </UiLabelsProvider>,
            );
            const text = container.textContent ?? '';

            expect(text).toContain('Farbthema');
            expect(text).toContain('Wie viel Platz eine Tabellenzeile einnimmt.');
            expect(text).toContain('Kompakt');
        });

        it('ships the English defaults when nothing is provided', () => {
            const text = mountPicker().container.textContent ?? '';

            expect(text).toContain('Table density');
            expect(text).toContain('How much room each table row takes.');
            expect(text).toContain('Light');
        });

        // A theme name is the consumer's data, so it is derived, not translated.
        it('derives a theme name from the name itself, past the label contract', () => {
            const { container } = render(
                <UiLabelsProvider labels={{ appearanceTheme: 'Thema' }}>
                    <AppearancePicker themes={['midnight-oil']} storagePrefix="k" />
                </UiLabelsProvider>,
            );

            expect(byId(container, 'appearance-theme-midnight-oil').textContent).toBe(
                'Midnight-oil',
            );
        });

        it('paints each theme swatch in the theme it offers, from the role token', () => {
            const swatch = byId(
                mountPicker().container,
                'appearance-theme-kingfisher',
            ).querySelector('[data-brix-theme]')!;

            expect(swatch.getAttribute('data-brix-theme')).toBe('kingfisher');
            expect(swatch.classList).toContain('bg-[var(--primary)]');
        });
    });

    describe('the controls', () => {
        it('gives every control the appearance-<group>-<value> test id', () => {
            const ids = [...mountPicker().container.querySelectorAll('[role="radio"]')].map(
                (option) => option.getAttribute('data-testid'),
            );

            expect(ids).toEqual([
                'appearance-theme-graphite',
                'appearance-theme-kingfisher',
                'appearance-mode-light',
                'appearance-mode-dark',
                'appearance-mode-system',
                'appearance-density-comfortable',
                'appearance-density-normal',
                'appearance-density-compact',
                'appearance-density-dense',
                'appearance-page-density-normal',
                'appearance-page-density-compact',
                'appearance-page-density-dense',
            ]);
        });

        it('names each group as a radiogroup', () => {
            const groups = mountPicker().container.querySelectorAll('[role="radiogroup"]');

            expect([...groups].map((group) => group.getAttribute('aria-label'))).toEqual([
                'Theme',
                'Mode',
                'Table density',
                'Page density',
            ]);
        });

        it('marks the unselected options aria-checked="false", not absent', () => {
            const states = [
                ...mountPicker().container.querySelectorAll('[data-testid^="appearance-density-"]'),
            ].map((option) => option.getAttribute('aria-checked'));

            expect(states).toEqual(['false', 'true', 'false', 'false']);
        });

        it('fills the selected segment and mutes the rest', () => {
            const { container } = mountPicker();
            const normal = byId(container, 'appearance-density-normal');
            const dense = byId(container, 'appearance-density-dense');

            expect(normal.classList).toContain('bg-primary');
            expect(normal.classList).toContain('text-primary-foreground');
            expect(dense.classList).toContain('text-muted-foreground');

            fireEvent.click(dense);

            expect(dense.classList).toContain('bg-primary');
            expect(normal.classList).toContain('text-muted-foreground');
        });

        it('keeps one tab stop per group, on the checked option', () => {
            const { container } = mountPicker();
            const stops = () =>
                [...container.querySelectorAll('[data-testid^="appearance-density-"]')].map(
                    (option) => option.getAttribute('tabindex'),
                );

            expect(stops()).toEqual(['-1', '0', '-1', '-1']);

            click(container, 'appearance-density-dense');

            expect(stops()).toEqual(['-1', '-1', '-1', '0']);
        });

        it('keeps the group reachable when nothing in it is checked', () => {
            root().dataset.brixTheme = 'noix';
            const stops = [
                ...mountPicker().container.querySelectorAll('[data-testid^="appearance-theme-"]'),
            ].map((option) => option.getAttribute('tabindex'));

            expect(stops).toEqual(['0', '-1']);
        });
    });

    describe('the keyboard', () => {
        it('moves the selection with the arrow keys, and wraps', () => {
            const { container } = mountPicker();
            const group = byId(container, 'appearance-density');

            fireEvent.keyDown(group, { key: 'ArrowRight' });
            expect(root().dataset.brixTableDensity).toBe('compact');
            expect(document.activeElement).toBe(byId(container, 'appearance-density-compact'));

            fireEvent.keyDown(group, { key: 'ArrowRight' });
            fireEvent.keyDown(group, { key: 'ArrowRight' });
            fireEvent.keyDown(group, { key: 'ArrowRight' });
            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.getItem('k.tableDensity')).toBe('normal');

            fireEvent.keyDown(group, { key: 'ArrowLeft' });
            expect(root().dataset.brixTableDensity).toBe('comfortable');
        });

        it('jumps to the ends with Home and End', () => {
            const { container } = mountPicker();
            const group = byId(container, 'appearance-page-density');

            fireEvent.keyDown(group, { key: 'End' });
            expect(root().dataset.brixPageDensity).toBe('dense');

            fireEvent.keyDown(group, { key: 'Home' });
            expect(root().dataset.brixPageDensity).toBeUndefined();
        });

        it('leaves other keys to the page', () => {
            const { container } = mountPicker();
            fireEvent.keyDown(byId(container, 'appearance-density'), { key: 'Tab' });

            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.length).toBe(0);
        });
    });

    describe('the layouts', () => {
        it('is the rows layout unless asked otherwise', () => {
            const { container } = mountPicker();
            const picker = container.firstElementChild!;

            expect(picker.getAttribute('data-layout')).toBe('rows');
            expect(byId(container, 'appearance-trigger')).toBeNull();
            expect(container.querySelectorAll('[role="radiogroup"]')).toHaveLength(4);
        });

        // The two layouts are the only roots on purpose, and both take what a consumer passes.
        it('has one root element in every layout, which takes what a consumer passes', () => {
            for (const layout of ['rows', 'popover', 'segment'] as const) {
                const { container, unmount } = mountPicker({
                    layout,
                    groups: ['mode'],
                    id: 'look',
                    className: 'mt-4',
                });
                const picker = container.firstElementChild!;

                expect(container.children).toHaveLength(1);
                expect(picker.getAttribute('data-layout')).toBe(layout);
                expect(picker.getAttribute('id')).toBe('look');
                expect(picker.classList).toContain('mt-4');
                unmount();
            }
        });

        it('explains every row in the rows layout', () => {
            const lines = [...mountPicker().container.querySelectorAll('p')].map(
                (line) => line.textContent,
            );

            expect(lines).toEqual([
                'The colour palette used across the whole application.',
                'Follow the system setting, or pin light or dark.',
                'How much room each table row takes.',
                'How tightly record and form pages are packed.',
            ]);
        });

        it('shows only the trigger in the popover layout, naming the current theme', () => {
            root().dataset.brixTheme = 'kingfisher';
            const { container } = mountPicker({ layout: 'popover' });
            const trigger = byId(container, 'appearance-trigger');

            expect(trigger.textContent).toBe('Kingfisher');
            // The visible text is the theme name, so the accessible name has to contain
            // it (WCAG 2.5.3) — hence a template, not a plain name.
            expect(trigger.getAttribute('aria-label')).toBe('Appearance settings: Kingfisher');
            expect(trigger.getAttribute('aria-label')).toContain(trigger.textContent);
            expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            expect(byId(container, 'appearance-panel')).toBeNull();
        });

        it('opens a named panel with the same four groups, densities under one heading', () => {
            const { container } = mountOpen();
            const panel = byId(container, 'appearance-panel');

            expect(panel.getAttribute('role')).toBe('dialog');
            expect(panel.getAttribute('aria-label')).toBe('Appearance');
            expect(byId(container, 'appearance-trigger').getAttribute('aria-expanded')).toBe(
                'true',
            );
            expect(panel.querySelectorAll('[role="radiogroup"]')).toHaveLength(4);
            expect(panel.textContent).toContain('Density');
            expect(panel.textContent).toContain('Tables');
            expect(panel.textContent).toContain('Pages');
            // The one-line explanations belong to the rows layout.
            expect(panel.textContent).not.toContain('How much room each table row takes.');
        });

        it('applies a pick made in the panel', () => {
            const { container } = mountOpen();
            click(container, 'appearance-density-compact');

            expect(root().dataset.brixTableDensity).toBe('compact');
            expect(byId(container, 'appearance-panel')).not.toBeNull();
        });

        it('follows the theme on the trigger as it changes', () => {
            const { container } = mountOpen();
            click(container, 'appearance-theme-kingfisher');

            expect(byId(container, 'appearance-trigger').textContent).toBe('Kingfisher');
        });

        // The attributes a consumer passes land on the root, and the component's own survive them.
        it('lets a consumer className win through tailwind-merge, and keeps the base classes', () => {
            const { container } = mountPicker({ layout: 'popover', className: 'inline-flex z-20' });
            const picker = container.firstElementChild!;

            expect(picker.classList).toContain('inline-flex');
            expect(picker.classList).not.toContain('inline-block');
            expect(picker.classList).toContain('relative');
            expect(picker.classList).toContain('z-20');
        });

        it('lands a data attribute on the root, and does not let a consumer overwrite data-slot or data-layout', () => {
            for (const layout of ['rows', 'popover', 'segment'] as const) {
                const { container, unmount } = mountPicker({
                    layout,
                    groups: ['mode'],
                    ...({
                        'data-x': 'y',
                        'data-slot': 'mine',
                        'data-layout': 'mine',
                    } as object),
                });
                const picker = container.firstElementChild!;

                expect(picker.getAttribute('data-x')).toBe('y');
                expect(picker.getAttribute('data-slot')).toBe('appearance-picker');
                expect(picker.getAttribute('data-layout')).toBe(layout);
                unmount();
            }
        });

        it('runs a consumer onKeyDown before its own Escape handling, which always runs after', () => {
            const order: string[] = [];
            const consumer = vi.fn(() => order.push('consumer'));
            const { container } = mountOpen({ onKeyDown: consumer });
            const trigger = byId(container, 'appearance-trigger');

            fireEvent.keyDown(trigger, { key: 'Escape' });
            order.push(byId(container, 'appearance-panel') === null ? 'closed' : 'open');

            expect(consumer).toHaveBeenCalledTimes(1);
            expect(order).toEqual(['consumer', 'closed']);
        });

        // Not a Vue case: in Vue the first offer is read once at setup, so a list that changes
        // later is not followed until something else is announced. Here it is read every render.
        it('follows a change of the themes it is given', () => {
            const { container, rerender } = mountPicker({ themes: ['graphite'] });
            expect(checked(container, 'theme')).toEqual(['appearance-theme-graphite']);

            rerender(<AppearancePicker themes={['kingfisher', 'graphite']} storagePrefix="k" />);

            expect(checked(container, 'theme')).toEqual(['appearance-theme-kingfisher']);
        });
    });

    // A panel pinned to the trigger's left edge runs off the right of the window when the
    // trigger sits at the right-hand end of a header, which is where an application's
    // appearance control lives — 123px over, and a horizontal scrollbar on the whole
    // document, measured at 1280px. The alignment is therefore a prop, not something a
    // consumer reaches in and overrides.
    describe('the panel alignment', () => {
        it('lines the panel up with the start edge unless asked otherwise', () => {
            const { container } = mountOpen();
            const panel = byId(container, 'appearance-panel');

            expect(panel.getAttribute('data-align')).toBe('start');
            expect(panel.classList).toContain('left-0');
            expect(panel.classList).not.toContain('right-0');
        });

        it('lines it up with the end edge on align="end"', () => {
            const { container } = mountOpen({ align: 'end' });
            const panel = byId(container, 'appearance-panel');

            expect(panel.getAttribute('data-align')).toBe('end');
            expect(panel.classList).toContain('right-0');
            expect(panel.classList).not.toContain('left-0');
        });
    });

    // A `full` group splits its row evenly, so each option gets the same width whatever
    // its label needs. In the panel that is 73px, and a glyph plus its gap took 18 of
    // them — enough to leave "Compact" rendered as "Comp…" at every window size, which
    // tells a reader nothing if they do not already know the three steps.
    describe('the density labels', () => {
        it('draws no glyph in the panel density rows, so the words have the room', () => {
            const { container } = mountOpen();
            const panel = byId(container, 'appearance-panel');
            const glyphs = (group: string) =>
                byId(panel, `appearance-${group}`).querySelectorAll('svg').length;

            expect(glyphs('density')).toBe(0);
            expect(glyphs('page-density')).toBe(0);
            // The mode glyphs are three different pictures and stay.
            expect(glyphs('mode')).toBeGreaterThan(0);
            expect(byId(panel, 'appearance-density-compact').textContent).toBe('Compact');
        });

        it('keeps them in the rows layout, which has the room', () => {
            const { container } = mountPicker();

            expect(
                byId(container, 'appearance-density').querySelectorAll('svg').length,
            ).toBeGreaterThan(0);
        });

        // Three theme names side by side are wider than a settings card on a 375px
        // screen. Wrapping keeps every label whole; `w-fit` alone pushed the page out to
        // 403px and gave it a horizontal scrollbar.
        it('wraps a group that does not fit rather than pushing the page sideways', () => {
            const { container } = mountPicker();

            expect(byId(container, 'appearance-theme').classList).toContain('flex-wrap');
        });
    });

    // The last 18 pixels the theme names needed. The selected segment is already filled,
    // and `aria-checked` carries the same fact to assistive technology, so the check in
    // the panel was a third telling of it — and it was the one costing "Kingfisher" its
    // last three letters.
    describe('the selected theme', () => {
        const checkMarks = (scope: ParentNode) =>
            scope.querySelectorAll('[data-testid^="appearance-theme-"] svg').length;

        it('is told by the fill alone in the panel, with no check beside the name', () => {
            root().dataset.brixTheme = 'kingfisher';
            const { container } = mountOpen();
            const panel = byId(container, 'appearance-panel');

            expect(checkMarks(panel)).toBe(0);
            expect(byId(panel, 'appearance-theme-kingfisher').textContent).toBe('Kingfisher');
            // Dropping the picture must not drop the fact: both signals that remain are
            // still there.
            expect(byId(panel, 'appearance-theme-kingfisher').getAttribute('aria-checked')).toBe(
                'true',
            );
            expect(byId(panel, 'appearance-theme-kingfisher').classList).toContain('font-semibold');
        });

        it('keeps its check in the rows layout, which has the room', () => {
            root().dataset.brixTheme = 'kingfisher';
            const { container } = mountPicker();

            expect(checkMarks(byId(container, 'appearance-theme'))).toBeGreaterThan(0);
        });
    });

    describe('the popover', () => {
        it('closes on a second press of the trigger', () => {
            const { container } = mountOpen();
            click(container, 'appearance-trigger');

            expect(byId(container, 'appearance-panel')).toBeNull();
        });

        it('closes on Escape and gives focus back to the trigger', () => {
            const { container } = mountOpen();
            const option = byId(container, 'appearance-theme-graphite');
            option.focus();

            fireEvent.keyDown(option, { key: 'Escape' });

            expect(byId(container, 'appearance-panel')).toBeNull();
            expect(document.activeElement).toBe(byId(container, 'appearance-trigger'));
        });

        it('closes on a press outside', () => {
            const { container } = mountOpen();
            pointerDown(document.body);

            expect(byId(container, 'appearance-panel')).toBeNull();
        });

        // jsdom does not perform the browser's own focus-on-mousedown, so the order is
        // modelled by hand, and in the real order: `pointerdown` first, which is where
        // this component listens, and the focus move after it. The assertion between the
        // two is the one that bites — a close that grabbed focus would be holding it.
        it('keeps focus where the outside press landed', () => {
            const { container } = mountOpen();
            const outside = document.createElement('button');
            document.body.append(outside);

            pointerDown(outside);
            expect(document.activeElement).toBe(document.body);

            outside.focus();

            expect(byId(container, 'appearance-panel')).toBeNull();
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });

        // The real order needs no modelling here: the press lands on something that takes
        // no focus, so focus is still inside the panel when `pointerdown` arrives and the
        // panel is about to be removed from under it. The trigger is where focus belongs.
        it('rescues focus from the panel it closes', () => {
            const { container } = mountOpen();
            byId(container, 'appearance-theme-graphite').focus();

            pointerDown(document.body);

            expect(document.activeElement).toBe(byId(container, 'appearance-trigger'));
        });

        it('keeps the Escape that closed it from reaching an enclosing dialog', () => {
            const outer = vi.fn();
            const { container } = render(
                <div onKeyDown={outer}>
                    <AppearancePicker themes={THEMES} storagePrefix="k" layout="popover" />
                </div>,
            );
            const trigger = byId(container, 'appearance-trigger');

            fireEvent.click(trigger);
            fireEvent.keyDown(trigger, { key: 'Escape' });

            expect(byId(container, 'appearance-panel')).toBeNull();
            expect(outer).not.toHaveBeenCalled();

            // A closed picker has no business swallowing Escape.
            fireEvent.keyDown(trigger, { key: 'Escape' });

            expect(outer).toHaveBeenCalledTimes(1);
        });

        it('stays open for a press inside it', () => {
            const { container } = mountOpen();
            pointerDown(byId(container, 'appearance-panel'));

            expect(byId(container, 'appearance-panel')).not.toBeNull();
        });

        it('stops listening for outside presses once it is closed', () => {
            const { container } = mountOpen();
            const remove = vi.spyOn(document, 'removeEventListener');

            click(container, 'appearance-trigger');
            expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);

            // And a press after closing cannot reach a stale handler that re-closes or
            // reopens anything.
            pointerDown(document.body);
            expect(byId(container, 'appearance-panel')).toBeNull();
            remove.mockRestore();
        });

        it('takes its listener with it when unmounted while open', () => {
            const remove = vi.spyOn(document, 'removeEventListener');
            const picker = mountOpen();
            picker.unmount();

            expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
            remove.mockRestore();
        });

        // The trigger's own deviation from the recipe (CLAUDE.md, "The control-state recipe"): a
        // 1px edge strengthened while the panel is open, and no offset gap.
        it('lifts the trigger edge while open, with the aria-expanded pair and no offset', () => {
            const { container } = mountPicker({ layout: 'popover' });
            const trigger = byId(container, 'appearance-trigger');

            for (const utility of [
                'aria-expanded:border-ring',
                'aria-expanded:ring-ring',
                'aria-expanded:ring-1',
            ]) {
                expect(trigger.classList).toContain(utility);
            }
            expect(trigger.className).not.toMatch(/aria-expanded:ring-offset/);
        });
    });
});

describe('AppearancePicker owned by the application', () => {
    /** A promise the test settles by hand. */
    function deferred() {
        let resolve!: () => void;
        let reject!: (error: unknown) => void;
        const promise = new Promise<void>((res, rej) => {
            resolve = res;
            reject = rej;
        });
        return { promise, resolve, reject };
    }

    const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    describe('models', () => {
        // Fails if: the picker without models stops applying through core and writing storage.
        it("keeps today's picker without models", () => {
            const { container } = mountPicker();
            click(container, 'appearance-mode-dark');
            click(container, 'appearance-theme-kingfisher');

            expect(root().classList.contains('dark')).toBe(true);
            expect(root().dataset.brixTheme).toBe('kingfisher');
            expect(localStorage.getItem('k.mode')).toBe('dark');
            expect(localStorage.getItem('k.theme')).toBe('kingfisher');
        });

        it('emits a change uncontrolled too', () => {
            const onModeChange = vi.fn(() => {
                // Applied before it was told.
                expect(root().classList.contains('dark')).toBe(true);
            });
            const onThemeChange = vi.fn();
            const onTableDensityChange = vi.fn();
            const onPageDensityChange = vi.fn();
            const { container } = mountPicker({
                onModeChange,
                onThemeChange,
                onTableDensityChange,
                onPageDensityChange,
            });
            click(container, 'appearance-mode-dark');
            click(container, 'appearance-theme-kingfisher');
            click(container, 'appearance-density-dense');
            click(container, 'appearance-page-density-compact');

            expect(onModeChange.mock.calls).toEqual([['dark']]);
            expect(onThemeChange.mock.calls).toEqual([['kingfisher']]);
            expect(onTableDensityChange.mock.calls).toEqual([['dense']]);
            expect(onPageDensityChange.mock.calls).toEqual([['compact']]);
        });

        it('shows a controlled value and applies nothing', () => {
            const onModeChange = vi.fn();
            const onThemeChange = vi.fn();
            const { container, rerender } = mountPicker({
                mode: 'dark',
                theme: 'kingfisher',
                onModeChange,
                onThemeChange,
            });
            expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);
            expect(checked(container, 'theme')).toEqual(['appearance-theme-kingfisher']);

            click(container, 'appearance-mode-light');
            click(container, 'appearance-theme-graphite');

            expect(onModeChange.mock.calls).toEqual([['light']]);
            expect(onThemeChange.mock.calls).toEqual([['graphite']]);
            expect(root().classList.contains('dark')).toBe(false);
            expect(root().dataset.brixTheme).toBeUndefined();
            expect(localStorage.getItem('k.mode')).toBeNull();
            // Still the handed value, until the owner hands another.
            expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);

            rerender(
                <AppearancePicker
                    themes={THEMES}
                    storagePrefix="k"
                    mode="light"
                    theme="kingfisher"
                />,
            );
            expect(checked(container, 'mode')).toEqual(['appearance-mode-light']);
        });

        it('controls one group and leaves the others to the document', () => {
            const { container } = mountPicker({ mode: 'dark' });
            click(container, 'appearance-density-dense');

            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(checked(container, 'density')).toEqual(['appearance-density-dense']);
        });

        // A `null` model is a value not loaded yet: the group is the document's until one is
        // handed, for what it shows and for what a pick does alike.
        it('counts a null model as not given', () => {
            root().classList.add('dark');
            const onModeChange = vi.fn();
            const { container } = mountPicker({ mode: null, onModeChange });
            expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);

            click(container, 'appearance-mode-light');
            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('light');
            expect(checked(container, 'mode')).toEqual(['appearance-mode-light']);
            expect(onModeChange.mock.calls).toEqual([['light']]);
        });

        it('moves a controlled value with the arrow keys and still applies nothing', () => {
            const onModeChange = vi.fn();
            const { container } = mountPicker({ mode: 'light', onModeChange });
            fireEvent.keyDown(byId(container, 'appearance-mode'), { key: 'ArrowRight' });

            expect(onModeChange.mock.calls).toEqual([['dark']]);
            expect(root().classList.contains('dark')).toBe(false);
        });
    });

    describe('persist', () => {
        it('calls persist after applying', () => {
            const seen: { dark: boolean; change: unknown }[] = [];
            const persist = vi.fn((change: unknown) => {
                seen.push({ dark: root().classList.contains('dark'), change });
            });
            const { container } = mountPicker({ persist });
            click(container, 'appearance-mode-dark');

            expect(seen).toEqual([
                { dark: true, change: { group: 'mode', value: 'dark', previous: 'light' } },
            ]);
        });

        it('names each group in the change', () => {
            const persist = vi.fn();
            root().dataset.brixTheme = 'graphite';
            const { container } = mountPicker({ persist });
            click(container, 'appearance-theme-kingfisher');
            click(container, 'appearance-density-compact');
            click(container, 'appearance-page-density-dense');

            expect(persist.mock.calls.map(([change]) => change)).toEqual([
                { group: 'theme', value: 'kingfisher', previous: 'graphite' },
                { group: 'tableDensity', value: 'compact', previous: 'normal' },
                { group: 'pageDensity', value: 'dense', previous: 'normal' },
            ]);
        });

        it('rolls back a rejected persist', async () => {
            const error = new Error('offline');
            const saving = deferred();
            const onPersistError = vi.fn();
            const { container } = mountPicker({ persist: () => saving.promise, onPersistError });
            click(container, 'appearance-mode-dark');
            expect(root().classList.contains('dark')).toBe(true);

            saving.reject(error);
            await flush();

            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('light');
            expect(onPersistError.mock.calls).toEqual([
                [error, { group: 'mode', value: 'dark', previous: 'light' }],
            ]);
            expect(checked(container, 'mode')).toEqual(['appearance-mode-light']);
        });

        it('rolls back a persist that throws', async () => {
            const error = new Error('no server');
            const onPersistError = vi.fn();
            const { container } = mountPicker({
                persist: () => {
                    throw error;
                },
                onPersistError,
            });
            click(container, 'appearance-density-dense');
            await flush();

            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(onPersistError.mock.calls[0]?.[0]).toBe(error);
        });

        it('rolls back only the latest pick of a group', async () => {
            const first = deferred();
            const second = deferred();
            const pending = [first, second];
            const onPersistError = vi.fn();
            const { container } = mountPicker({
                persist: () => pending.shift()!.promise,
                onPersistError,
            });

            click(container, 'appearance-mode-dark');
            click(container, 'appearance-mode-system');
            second.resolve();
            await flush();
            first.reject(new Error('late'));
            await flush();

            // The later pick stands; the stale rejection is still reported.
            expect(localStorage.getItem('k.mode')).toBe('system');
            expect(onPersistError.mock.calls).toEqual([
                [expect.any(Error), { group: 'mode', value: 'dark', previous: 'light' }],
            ]);
        });

        it('keeps the picks of other groups out of a rollback', async () => {
            const mode = deferred();
            const persist = vi.fn((change: { group: string }) =>
                change.group === 'mode' ? mode.promise : undefined,
            );
            const { container } = mountPicker({ persist });
            click(container, 'appearance-mode-dark');
            click(container, 'appearance-density-dense');
            mode.reject(new Error('offline'));
            await flush();

            expect(root().classList.contains('dark')).toBe(false);
            expect(root().dataset.brixTableDensity).toBe('dense');
        });

        // Fails if: the picker re-reads the mode from a storage that answers the old value after
        // a write (a server snapshot), and checks Light on a dark page.
        it('shows the picked mode with a storage that reads back late', async () => {
            setAppearanceStorage({ read: () => 'light', write: () => Promise.resolve() });
            const { container } = mountPicker();
            click(container, 'appearance-mode-system');
            await flush();
            expect(checked(container, 'mode')).toEqual(['appearance-mode-system']);

            click(container, 'appearance-mode-dark');
            await flush();
            expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);
        });

        // Fails if: localStorage refuses the write (a full quota) while it still reads the old
        // mode, and the picker checks Light on a page drawn dark.
        it('shows the picked mode when localStorage refuses the write', async () => {
            localStorage.setItem('k.mode', 'light');
            const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new DOMException('full', 'QuotaExceededError');
            });
            try {
                const { container } = mountPicker();
                click(container, 'appearance-mode-dark');
                await flush();

                expect(document.documentElement.classList.contains('dark')).toBe(true);
                expect(checked(container, 'mode')).toEqual(['appearance-mode-dark']);
            } finally {
                setItem.mockRestore();
                // A write that succeeds hands the key back to localStorage for the next case.
                applyTheme('light', 'k.mode');
            }
        });

        // Fails if: a rejection that settles after unmount calls back into the picker that is
        // gone. The rollback still happens (the unsaved choice must not stay applied), and
        // nothing is told, as in the Vue package.
        it('rolls back after unmount and reports nothing', async () => {
            const saving = deferred();
            const onPersistError = vi.fn();
            const { container, unmount } = mountPicker({
                persist: () => saving.promise,
                onPersistError,
            });
            click(container, 'appearance-mode-dark');
            unmount();

            saving.reject(new Error('offline'));
            await flush();

            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('light');
            expect(onPersistError).not.toHaveBeenCalled();
        });

        it('never persists a controlled pick', () => {
            const persist = vi.fn();
            const { container } = mountPicker({ mode: 'light', persist });
            click(container, 'appearance-mode-dark');

            expect(persist).not.toHaveBeenCalled();
            expect(root().classList.contains('dark')).toBe(false);
        });
    });

    describe('disabled', () => {
        it('disables every option', () => {
            const { container } = mountPicker({ disabled: true });
            const options = [...container.querySelectorAll('[role="radio"]')];
            expect(options.length).toBe(12);
            for (const option of options) {
                expect(option.hasAttribute('disabled')).toBe(true);
                // The recipe's fade, from Button's own class string.
                expect(option.className).toContain('disabled:opacity-50');
            }
        });

        it('applies nothing while disabled', () => {
            const onModeChange = vi.fn();
            const { container } = mountPicker({ disabled: true, onModeChange });
            click(container, 'appearance-mode-dark');
            fireEvent.keyDown(byId(container, 'appearance-mode'), { key: 'ArrowRight' });

            expect(root().classList.contains('dark')).toBe(false);
            expect(onModeChange).not.toHaveBeenCalled();
        });

        it('announces the reason', () => {
            const { container } = mountPicker({
                disabled: true,
                disabledReason: 'Set by the manager',
            });
            const reason = container.querySelector('[data-slot="appearance-disabled-reason"]')!;
            expect(reason.textContent).toBe('Set by the manager');
            // The reason was an `sr-only` element; it is the visible note's text now.
            expect(reason.className).toBe('');
            const groups = [...container.querySelectorAll('[role="radiogroup"]')];
            expect(groups.length).toBe(4);
            for (const group of groups) {
                expect(group.getAttribute('aria-describedby')).toBe(reason.id);
            }
        });

        it('names no reason while enabled or without one', () => {
            for (const props of [{ disabledReason: 'Set by the manager' }, { disabled: true }]) {
                const { container, unmount } = mountPicker(props);
                expect(container.querySelector('[data-slot="appearance-disabled-reason"]')).toBe(
                    null,
                );
                for (const group of container.querySelectorAll('[role="radiogroup"]')) {
                    expect(group.hasAttribute('aria-describedby')).toBe(false);
                }
                unmount();
            }
        });

        it('opens the popover while disabled', () => {
            const { container } = mountPicker({
                layout: 'popover',
                disabled: true,
                disabledReason: 'Set by the manager',
            });
            const trigger = byId(container, 'appearance-trigger');
            expect(trigger.hasAttribute('disabled')).toBe(false);
            fireEvent.click(trigger);

            expect(byId(container, 'appearance-panel')).not.toBeNull();
            const id = container.querySelector('[data-slot="appearance-disabled-reason"]')!.id;
            for (const group of container.querySelectorAll('[role="radiogroup"]')) {
                expect(group.getAttribute('aria-describedby')).toBe(id);
            }
        });
    });

    describe('groups', () => {
        it('draws only the groups asked for', () => {
            const { container } = mountPicker({ groups: ['mode'] });
            expect(byId(container, 'appearance-mode')).not.toBeNull();
            expect(byId(container, 'appearance-theme')).toBeNull();
            expect(byId(container, 'appearance-density')).toBeNull();
            expect(byId(container, 'appearance-page-density')).toBeNull();
        });

        it("keeps the picker's own order, not the array's", () => {
            const { container } = mountPicker({ groups: ['pageDensity', 'theme'] });
            expect(
                [...container.querySelectorAll('[role="radiogroup"]')].map((group) =>
                    group.getAttribute('data-testid'),
                ),
            ).toEqual(['appearance-theme', 'appearance-page-density']);
        });

        // Fails if: a popover that offers no theme still names one on its trigger.
        it('names no theme on the trigger without the theme group', () => {
            root().dataset.brixTheme = 'kingfisher';
            const trigger = byId(
                mountPicker({ layout: 'popover', groups: ['mode'] }).container,
                'appearance-trigger',
            );
            expect(trigger.textContent).toBe('Appearance');
            expect(trigger.getAttribute('aria-label')).toBeNull();
        });

        it('keeps the density heading while one axis is drawn', () => {
            const { container } = mountOpen({ groups: ['tableDensity'] });
            const panel = byId(container, 'appearance-panel');

            expect(panel.textContent).toContain('Density');
            expect(byId(panel, 'appearance-density')).not.toBeNull();
            expect(byId(panel, 'appearance-page-density')).toBeNull();
            expect(byId(panel, 'appearance-mode')).toBeNull();
        });

        it('drops the density heading with both axes', () => {
            const { container } = mountOpen({ groups: ['theme', 'mode'] });
            expect(byId(container, 'appearance-panel').textContent).not.toContain('Density');
        });
    });

    describe('portal', () => {
        it('keeps the panel in place without portal', () => {
            const { container } = mountOpen();
            const picker = container.querySelector('[data-slot="appearance-picker"]')!;
            const panel = byId(container, 'appearance-panel');
            expect(panel.parentElement).toBe(picker);
        });

        it('teleports the panel with portal', async () => {
            const { container } = mountPicker({ layout: 'popover', portal: true });
            const trigger = byId(container, 'appearance-trigger');
            trigger.focus();
            fireEvent.click(trigger);
            await flush();

            const panel = document.querySelector<HTMLElement>('[data-testid="appearance-panel"]');
            expect(panel).not.toBeNull();
            expect(container.contains(panel)).toBe(false);
            expect(document.body.contains(panel)).toBe(true);
            expect(byId(panel!, 'appearance-mode')).not.toBeNull();
            // The picker's own look, carried onto the shell's panel.
            expect(panel!.className).toContain('w-85');
            expect(panel!.className).toContain('rounded-xl');
            expect(trigger.getAttribute('aria-expanded')).toBe('true');

            fireEvent.keyDown(panel!, { key: 'Escape' });
            await flush();

            expect(document.querySelector('[data-testid="appearance-panel"]')).toBeNull();
            expect(document.activeElement).toBe(trigger);
        });

        it('applies a pick made in the teleported panel', async () => {
            const { container } = mountPicker({ layout: 'popover', portal: true });
            fireEvent.click(byId(container, 'appearance-trigger'));
            await flush();
            fireEvent.click(byId(document, 'appearance-mode-dark'));
            await flush();

            expect(root().classList.contains('dark')).toBe(true);
            expect(document.querySelector('[data-testid="appearance-panel"]')).not.toBeNull();
        });
    });
});

// The owner's decision of 2026-12-13 (`docs/design/appearance-picker-density-grid.html`): four
// equal segments cut "Comfortable" and "Compact" in the panel, so there the table density is two
// rows of two. Only the table axis asks for it, and only in the panel.
describe('the table density grid in the panel', () => {
    const GRID = ['grid', 'grid-cols-2'];
    const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    /** The classes of each group in `scope`, by its `data-testid`. */
    const groupClasses = (scope: ParentNode): Record<string, string[]> =>
        Object.fromEntries(
            [...scope.querySelectorAll<HTMLElement>('[role="radiogroup"]')].map((group) => [
                group.dataset.testid!,
                [...group.classList],
            ]),
        );

    const expectGridOnTablesOnly = (scope: ParentNode) => {
        const classes = groupClasses(scope);
        expect(Object.keys(classes)).toEqual([
            'appearance-theme',
            'appearance-mode',
            'appearance-density',
            'appearance-page-density',
        ]);
        expect(classes['appearance-density']).toEqual(expect.arrayContaining(GRID));
        expect(classes['appearance-density']).not.toContain('flex');
        for (const name of ['appearance-theme', 'appearance-mode', 'appearance-page-density']) {
            expect(classes[name]).toContain('flex');
            expect(classes[name]).not.toContain('grid');
            expect(classes[name]).not.toContain('grid-cols-2');
        }
    };

    // Fails if: the panel drawn in place draws the table density as one row, or another group
    // as a grid.
    it('draws the table density as two columns in the panel drawn in place', () => {
        const { container } = mountOpen();
        expectGridOnTablesOnly(byId(container, 'appearance-panel'));
    });

    // Fails if: the portalled panel draws the table density as one row, or another group as a
    // grid.
    it('draws the table density as two columns in the portalled panel', async () => {
        const { container } = mountPicker({ layout: 'popover', portal: true });
        fireEvent.click(byId(container, 'appearance-trigger'));
        await flush();
        const panel = document.querySelector<HTMLElement>('[data-testid="appearance-panel"]')!;
        expect(container.contains(panel)).toBe(false);
        expectGridOnTablesOnly(panel);
    });

    // Fails if: the rows layout's table density takes the grid.
    it('leaves every group of the rows layout a row', () => {
        const { container } = mountPicker();
        for (const classes of Object.values(groupClasses(container))) {
            expect(classes).toContain('flex');
            expect(classes).not.toContain('grid');
        }
    });

    // Fails if: the grid is inferred from four options rather than asked for by the table axis.
    it('keeps a theme group of four a single row in the panel', () => {
        const { container } = mountOpen({
            themes: ['graphite', 'kingfisher', 'noix', 'harbor'],
        });
        const theme = byId(container, 'appearance-theme');

        expect(theme.querySelectorAll('[role="radio"]')).toHaveLength(4);
        expect([...theme.classList]).toContain('flex');
        expect([...theme.classList]).not.toContain('grid');
        expect([...theme.classList]).not.toContain('grid-cols-2');
    });

    // Fails if: the grid changes the keys: ArrowDown is still the next option, in order.
    it('keeps the keys linear in the grid', () => {
        const { container } = mountOpen();
        const group = byId(container, 'appearance-density');
        click(container, 'appearance-density-comfortable');

        fireEvent.keyDown(group, { key: 'ArrowDown' });
        expect(checked(container, 'density')).toEqual(['appearance-density-normal']);
        expect(document.activeElement).toBe(byId(container, 'appearance-density-normal'));

        fireEvent.keyDown(group, { key: 'ArrowDown' });
        expect(root().dataset.brixTableDensity).toBe('compact');
        fireEvent.keyDown(group, { key: 'ArrowUp' });
        expect(checked(container, 'density')).toEqual(['appearance-density-normal']);
        fireEvent.keyDown(group, { key: 'End' });
        expect(root().dataset.brixTableDensity).toBe('dense');
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(root().dataset.brixTableDensity).toBe('comfortable');
    });

    // Fails if: the grid changes what a disabled picker draws or does.
    it('keeps the grid disabled as before', () => {
        const onTableDensityChange = vi.fn();
        const { container } = mountOpen({
            disabled: true,
            disabledReason: 'Set by the manager',
            onTableDensityChange,
        });
        const group = byId(container, 'appearance-density');

        expect([...group.classList]).toEqual(expect.arrayContaining(GRID));
        const options = [...group.querySelectorAll('[role="radio"]')];
        expect(options).toHaveLength(4);
        for (const option of options) {
            expect(option.hasAttribute('disabled')).toBe(true);
            expect(option.className).toContain('disabled:opacity-50');
        }
        fireEvent.keyDown(group, { key: 'ArrowDown' });
        expect(root().dataset.brixTableDensity).toBeUndefined();
        expect(onTableDensityChange).not.toHaveBeenCalled();
    });
});

// The markup the picker rendered at the commit before the visible reason existed, for six cases
// with no `disabledReason`: the SHA-256 of each case's exact HTML and its length, taken from
// that commit's sources (the HTML runs to 17 kB a case, too long to inline).
const BASE_CASES: Record<string, unknown>[] = [
    {},
    { disabled: true },
    { groups: ['mode', 'tableDensity'] },
    { layout: 'popover' },
    { layout: 'popover', open: true },
    { layout: 'popover', disabled: true, open: true },
];

// Retaken when the table density gained its fourth segment, `comfortable`: the base's markup
// with that one segment added, as the readable snapshots below show line by line.
// Cases 4 and 5 retaken when the panel drew the table density as two rows of two: the table
// group's class string alone, `grid grid-cols-2` in place of `flex`.
// Cases 0 to 2 retaken on 2027-01-02, when the rows layout turned to its own width: the card's
// container and `w-full` and a row's two `sm:` utilities alone, as `rows.txt` shows.
const BASE_MARKUP: [string, number][] = [
    ['01e326a46348e21ce693d7fdac84b685afc38f1c5b65be26dc4d38743b1b510f', 18167],
    ['2408b0a9b54412647f3af9de5ba4a61dd0f03ff622ff6ac1b4cb5dea74d9aa49', 18311],
    ['f91817ade6f63290fa45e549df4a88f679de8d9a6c4f9867e07bc70d93552894', 10301],
    ['7cd8a7af2c97afec6b06fbbae13adf74a20b1aaa0c98d0fbf4bd72db9867ed9a', 1803],
    ['a93c3c7b9e07fc2d4d913f4479d9ca52ac206b95ff2504ca11d30c09c6db72f1', 18252],
    ['f976a9f00e05c940f9d21bc87b7652b4d4d4bd0dd55a0349c871d511569284eb', 18396],
];

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('the picker without a reason', () => {
    // Fails if: a picker that gives no reason draws anything but the base's markup.
    it('renders the markup it rendered before the note existed', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const [index, { open, ...props }] of BASE_CASES.entries()) {
            clearAppearance();
            const { container, unmount } = render(
                <AppearancePicker
                    themes={['graphite', 'kingfisher']}
                    storagePrefix="k"
                    {...props}
                />,
            );
            if (open) {
                fireEvent.click(container.querySelector('[data-testid="appearance-trigger"]')!);
            }
            const html = container.innerHTML;
            expect([sha256(html), html.length], `case ${index}`).toEqual(BASE_MARKUP[index]);
            unmount();
        }
        vi.restoreAllMocks();
    });
});

/**
 * The same markup made readable: a tag to a line and every id numbered in order of appearance,
 * so a failure prints a diff that names the place. Taken from the base's sources, as the hashes.
 */
const readable = (html: string): string => {
    const ids = [...new Set([...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]!))];
    let out = html;
    // The longest first, so that no id is replaced inside a longer one.
    const longestFirst = [...ids].sort((a, b) => b.length - a.length);
    for (const id of longestFirst) out = out.split(id).join(`id-${ids.indexOf(id) + 1}`);
    return `${out.replace(/></g, '>\n<')}\n`;
};

const READABLE_CASES: [string, Record<string, unknown>][] = [
    ['rows', {}],
    ['popover-shut', { layout: 'popover' }],
    ['popover-open', { layout: 'popover', open: true }],
    ['portal-open', { layout: 'popover', portal: true, open: true }],
];

describe('the picker without a reason, readable', () => {
    for (const [name, { open, ...props }] of READABLE_CASES) {
        // Fails if: a picker that gives no reason draws anything but the base's markup here.
        it(`renders the base's markup: ${name}`, async () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container } = render(
                <AppearancePicker
                    themes={['graphite', 'kingfisher']}
                    storagePrefix="k"
                    {...props}
                />,
            );
            if (open) {
                fireEvent.click(container.querySelector('[data-testid="appearance-trigger"]')!);
            }
            // The portalled panel is outside the picker, so the portal reads the whole body.
            const html = props.portal ? document.body.innerHTML : container.innerHTML;
            await expect(readable(html)).toMatchFileSnapshot(
                `../../../snapshots/appearance-picker/${name}.txt`,
            );
            vi.restoreAllMocks();
        });
    }
});

describe('the visible reason', () => {
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
    const REASON = 'The workshop sets the appearance on this shared screen.';
    const note = (root: ParentNode) =>
        root.querySelector<HTMLElement>('[data-slot="appearance-disabled-note"]');
    const describedText = (root: ParentNode) =>
        [...root.querySelectorAll('[role="radiogroup"]')].map(
            (group) =>
                document.getElementById(group.getAttribute('aria-describedby') ?? '')
                    ?.textContent ?? '',
        );
    const picker = (props: Record<string, unknown>) =>
        render(
            <AppearancePicker themes={['graphite', 'kingfisher']} storagePrefix="k" {...props} />,
        ).container;

    // Fails if: the reason is not seen, not read first, or fades with the groups.
    it('opens the panel on a focused note above the faded groups', () => {
        const root = picker({ layout: 'popover', disabled: true, disabledReason: REASON });
        fireEvent.click(root.querySelector('[data-testid="appearance-trigger"]')!);
        const box = note(root)!;
        expect(box.textContent).toBe(REASON);
        expect(box.getAttribute('tabindex')).toBe('-1');
        expect(box).toBe(document.activeElement);
        expect(box.className).not.toContain('opacity-50');
        expect(box.className.split(' ')).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground']),
        );
        expect(box.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
        expect(root.querySelector('[data-testid="appearance-panel"]')!.firstElementChild).toBe(box);
        const texts = describedText(root);
        expect(texts.length).toBe(4);
        expect(texts.every((text) => text === REASON)).toBe(true);
    });

    // Fails if: Escape stops closing the panel while the note holds the focus.
    it('closes on Escape from the note', () => {
        const root = picker({ layout: 'popover', disabled: true, disabledReason: REASON });
        fireEvent.click(root.querySelector('[data-testid="appearance-trigger"]')!);
        fireEvent.keyDown(note(root)!, { key: 'Escape' });
        expect(root.querySelector('[data-testid="appearance-panel"]')).toBeNull();
    });

    // Fails if: the rows layout hides the reason, or puts it anywhere but first.
    it('draws the note as the first row of the rows layout', () => {
        const root = picker({ disabled: true, disabledReason: REASON });
        const box = note(root)!;
        expect(root.firstElementChild!.firstElementChild).toBe(box);
        // Nothing focuses the rows note, so it is not a focus target.
        expect(box.hasAttribute('tabindex')).toBe(false);
        expect(readable(box.outerHTML)).toMatchInlineSnapshot(`
          "<div data-slot="appearance-disabled-note" class="bg-muted text-foreground flex items-start gap-2.5 text-[13px] leading-[1.45] outline-none px-6 py-3">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 mt-px shrink-0">
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2">
          </rect>
          <path d="M7 11V7a5 5 0 0 1 10 0v4">
          </path>
          </svg>
          <span id="id-1" data-slot="appearance-disabled-reason">The workshop sets the appearance on this shared screen.</span>
          </div>
          "
        `);
        expect(box.textContent).toBe(REASON);
        expect(box.className).not.toContain('opacity-50');
        for (const title of root.querySelectorAll('h3')) {
            expect(title.className).not.toContain('opacity-50');
        }
        expect(describedText(root).every((text) => text === REASON)).toBe(true);
    });

    // Fails if: a disabled picker with no reason is silent, or an enabled one warns.
    it('warns once when disabled comes without a reason', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        warn.mockClear();
        const root = picker({ disabled: true });
        expect(note(root)).toBeNull();
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('disabledReason');
        warn.mockClear();
        picker({ disabledReason: REASON });
        picker({ disabled: true, disabledReason: REASON });
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: StrictMode's second run of the mount effect prints the warning again.
    it('warns once under StrictMode', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(
            <StrictMode>
                <AppearancePicker themes={['graphite', 'kingfisher']} storagePrefix="k" disabled />
            </StrictMode>,
        );
        expect(warn.mock.calls.map((call) => String(call[0]).split('\n')[0])).toEqual([
            expect.stringContaining('disabledReason'),
        ]);
    });

    // Fails if: the portalled panel takes its first focus anywhere but the note.
    it('focuses the note in the portalled panel', async () => {
        const root = picker({
            layout: 'popover',
            portal: true,
            disabled: true,
            disabledReason: REASON,
        });
        fireEvent.click(root.querySelector('[data-testid="appearance-trigger"]')!);
        await flush();
        const box = document.querySelector('[data-slot="appearance-disabled-note"]');
        expect(box?.textContent).toBe(REASON);
        expect(document.activeElement).toBe(box);
    });

    // Fails if: a shut picker loses the hidden reason beside its trigger.
    it('keeps the hidden reason beside the trigger while the panel is shut', () => {
        const root = picker({ layout: 'popover', disabled: true, disabledReason: REASON });
        const reason = root.querySelector('[data-slot="appearance-disabled-reason"]')!;
        expect(reason.className).toBe('sr-only');
        expect(note(root)).toBeNull();
    });
});

describe('themeLabels', () => {
    const LABELS = { graphite: 'Cast iron', ghost: 'Nobody' };

    // Fails if: an option, in either layout, draws the derived name where a label is given.
    it('draws a given label for an option in both layouts and keeps the value', () => {
        const rows = mountPicker({ themeLabels: LABELS });
        const option = byId(rows.container, 'appearance-theme-graphite');
        expect(option.textContent).toBe('Cast iron');
        expect(byId(rows.container, 'appearance-theme-kingfisher').textContent).toBe('Kingfisher');
        fireEvent.click(option);
        expect(root().dataset.brixTheme).toBe('graphite');
        expect(localStorage.getItem('k.theme')).toBe('graphite');

        cleanup();
        const panel = mountOpen({ themeLabels: LABELS });
        expect(byId(panel.container, 'appearance-theme-graphite').textContent).toBe('Cast iron');
    });

    // Fails if: the trigger still names the derived theme name.
    it('names the shown theme by its label on the trigger', () => {
        applyThemeName('graphite', 'k.theme');
        const picker = mountPicker({ layout: 'popover', themeLabels: LABELS });
        const text = byId(picker.container, 'appearance-trigger').textContent;
        expect(text).toContain('Cast iron');
        expect(text).not.toContain('Graphite');
    });

    // Fails if: an empty or whitespace label is drawn, or an unknown key adds an option.
    it('falls back for an empty label and ignores a key that names no theme', () => {
        const picker = mountPicker({
            themeLabels: { graphite: '', kingfisher: '   ', ghost: 'X' },
        });
        expect(byId(picker.container, 'appearance-theme-graphite').textContent).toBe('Graphite');
        expect(byId(picker.container, 'appearance-theme-kingfisher').textContent).toBe(
            'Kingfisher',
        );
        expect(byId(picker.container, 'appearance-theme-ghost')).toBeNull();
    });
});

describe('the rows layout', () => {
    // Fails if: the rows follow the window again, so a picker in a narrow column of a wide page
    // squeezes its text; the container is queried by the element that declares it, which no
    // browser resolves; the text loses its floor; or another layout becomes this container.
    it("stacks a row by the picker's own width, and only in the rows layout", () => {
        const { container } = render(<AppearancePicker themes={THEMES} storagePrefix="k" />);
        const root = container.querySelector<HTMLElement>('[data-layout="rows"]')!;
        expect([...root.classList]).toEqual(
            expect.arrayContaining(['@container/appearance-rows', 'w-full']),
        );
        const rows = [...root.children];
        expect(rows).toHaveLength(4);
        for (const row of rows) {
            expect([...row.classList]).toEqual([
                'grid',
                'gap-3',
                'px-6',
                'py-4',
                '@min-[48rem]/appearance-rows:grid-cols-[minmax(15rem,1fr)_auto]',
                '@min-[48rem]/appearance-rows:items-center',
            ]);
        }
        cleanup();
        for (const layout of ['popover', 'segment'] as const) {
            const other = render(
                <AppearancePicker
                    themes={THEMES}
                    storagePrefix="k"
                    layout={layout}
                    groups={['mode']}
                />,
            );
            expect(other.container.innerHTML).not.toContain('appearance-rows');
            cleanup();
        }
    });
});

describe('the segment layout', () => {
    const REASON = 'Your workshop sets the mode for every account.';
    const segment = (props: Props = {}) =>
        mountPicker({ layout: 'segment', groups: ['mode'], ...props });
    // A spy that is already in place is handed back with its calls, so it is cleared here.
    const quiet = () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        warn.mockClear();
        return warn;
    };
    const classes = (el: Element) => [...el.classList];
    afterEach(() => vi.restoreAllMocks());

    // Fails if: the segment draws a card, a description or more than the one group.
    it('draws one group alone, in a container at its full width', () => {
        const warn = quiet();
        const { container } = segment();
        const picker = container.firstElementChild!;
        expect(picker.getAttribute('data-slot')).toBe('appearance-picker');
        expect(picker.getAttribute('data-layout')).toBe('segment');
        expect(classes(picker)).toEqual(['@container/appearance', 'w-full']);
        expect(picker.querySelectorAll('[role="radiogroup"]')).toHaveLength(1);
        expect(byId(picker, 'appearance-mode')).not.toBeNull();
        expect(picker.querySelector('p')).toBeNull();
        expect(byId(picker, 'appearance-trigger')).toBeNull();
        expect(picker.querySelector('[data-slot="appearance-heading"]')).toBeNull();
        expect(classes(picker.querySelector('[role="radiogroup"]')!)).not.toContain('w-fit');
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: more than one group is drawn, the wrong one is, or the warning is missing or
    // repeated (StrictMode runs the mount effect twice).
    it('draws the first group in its own order and warns once', () => {
        const warn = quiet();
        const { container, unmount } = render(
            <StrictMode>
                <AppearancePicker
                    themes={THEMES}
                    storagePrefix="k"
                    layout="segment"
                    groups={['pageDensity', 'mode']}
                />
            </StrictMode>,
        );
        expect(
            [...container.querySelectorAll('[role="radiogroup"]')].map((group) =>
                group.getAttribute('data-testid'),
            ),
        ).toEqual(['appearance-mode']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`layout="segment"` draws one group');
        unmount();

        warn.mockClear();
        const all = mountPicker({ layout: 'segment' });
        expect(
            [...all.container.querySelectorAll('[role="radiogroup"]')].map((group) =>
                group.getAttribute('data-testid'),
            ),
        ).toEqual(['appearance-theme']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('names 4');
    });

    // Fails if: the group loses its name, or is named twice with the heading drawn.
    it('names the group by its title, or by the heading it draws', () => {
        const bare = segment().container.querySelector('[role="radiogroup"]')!;
        expect(bare.getAttribute('aria-label')).toBe('Mode');
        expect(bare.getAttribute('aria-labelledby')).toBeNull();
        cleanup();

        const { container } = segment({ heading: true });
        const picker = container.firstElementChild!;
        const heading = picker.querySelector('[data-slot="appearance-heading"]')!;
        const group = picker.querySelector('[role="radiogroup"]')!;
        expect(heading.textContent).toBe('Mode');
        expect(classes(heading)).toEqual(
            expect.arrayContaining(['uppercase', 'text-xs', 'font-semibold', 'mb-2']),
        );
        expect(group.getAttribute('aria-label')).toBeNull();
        expect(document.getElementById(group.getAttribute('aria-labelledby')!)).toBe(heading);
        expect(picker.firstElementChild).toBe(heading);
    });

    // Fails if: `heading` reaches another layout.
    it('ignores heading in the other layouts', () => {
        const { container } = mountPicker({ heading: true, groups: ['mode'] });
        expect(container.querySelector('[data-slot="appearance-heading"]')).toBeNull();
        expect(container.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe(
            'Mode',
        );
    });

    // Fails if: the reason is not above the segment, is focusable, or is not what names it.
    it('draws the reason above the segment, never focused, and describes the group', () => {
        const { container } = segment({ disabled: true, disabledReason: REASON, heading: true });
        const note = container.querySelector('[data-slot="appearance-disabled-note"]')!;
        const group = container.querySelector('[role="radiogroup"]')!;
        expect(note.textContent).toBe(REASON);
        expect(note.getAttribute('tabindex')).toBeNull();
        expect(classes(note)).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground', 'rounded-lg', 'mb-2']),
        );
        expect(document.activeElement).not.toBe(note);
        expect(note.nextElementSibling).toBe(group);
        expect(document.getElementById(group.getAttribute('aria-describedby')!)?.textContent).toBe(
            REASON,
        );
        for (const option of group.querySelectorAll('[role="radio"]')) {
            expect(option.hasAttribute('disabled')).toBe(true);
        }
        click(group, 'appearance-mode-dark');
        expect(localStorage.length).toBe(0);
    });

    // Fails if: the options lose the record's strings, or the glyph's threshold.
    it('shares the width at px-1 and drops the mode glyphs below 14.25rem', () => {
        const { container } = segment();
        for (const option of container.querySelectorAll('[role="radio"]')) {
            expect(classes(option)).toEqual(
                expect.arrayContaining(['min-w-0', 'flex-1', 'px-1', 'text-xs', 'h-7']),
            );
            expect(classes(option)).not.toContain('px-2');
            expect(classes(option.querySelector('svg')!)).toEqual([
                '@max-[14.25rem]/appearance:hidden',
            ]);
            expect(classes(option).some((name) => name.includes('17.5rem'))).toBe(false);
        }
        expect(classes(container.querySelector('[role="radiogroup"]')!)).not.toContain(
            '@max-[17.5rem]/appearance:flex-col',
        );
    });

    // Fails if: the theme group does not stack below 17.5rem, or loses its swatches.
    it('stacks the theme group below 17.5rem and keeps the swatches', () => {
        const { container } = segment({ groups: ['theme'] });
        const group = container.querySelector('[role="radiogroup"]')!;
        expect(classes(group)).toContain('@max-[17.5rem]/appearance:flex-col');
        for (const option of group.querySelectorAll('[role="radio"]')) {
            expect(classes(option)).toEqual(
                expect.arrayContaining([
                    'min-w-0',
                    'flex-1',
                    'px-1',
                    '@max-[17.5rem]/appearance:flex-none',
                    '@max-[17.5rem]/appearance:justify-start',
                    '@max-[17.5rem]/appearance:px-2',
                ]),
            );
            expect(option.querySelector('[data-brix-theme]')).not.toBeNull();
        }
        // No check beside the selected name: the room goes to the name.
        expect(group.querySelectorAll('svg')).toHaveLength(0);
    });

    // Fails if: a threshold is written in a form Tailwind compiles to nothing.
    it('compiles both thresholds to container queries on the picker', async () => {
        const compiler = await compile('@theme { --spacing: 0.25rem; } @tailwind utilities;', {
            base: '/',
        });
        const css = compiler.build([
            '@container/appearance',
            '@max-[14.25rem]/appearance:hidden',
            '@max-[17.5rem]/appearance:flex-col',
            '@max-[17.5rem]/appearance:flex-none',
            '@max-[17.5rem]/appearance:justify-start',
            '@max-[17.5rem]/appearance:px-2',
        ]);
        expect(css).toContain('container-name: appearance');
        expect(css).toMatch(/@container appearance \(width < 14\.25rem\) \{[^}]*display: none/);
        const stack = css.slice(css.indexOf('@container appearance (width < 17.5rem)'));
        expect(stack).toContain('flex-direction: column');
        expect(stack).toContain('flex: none');
        expect(stack).toContain('justify-content: flex-start');
        expect(stack).toContain('padding-inline');
    });

    // Fails if: the segment's keys differ from the other layouts' segment.
    it('moves the selection with the arrow keys, wrapping, and jumps with Home and End', () => {
        applyThemeName('graphite', 'k.theme');
        const { container } = segment({ groups: ['theme'] });
        const group = container.querySelector('[role="radiogroup"]')!;

        fireEvent.keyDown(group, { key: 'ArrowDown' });
        expect(root().dataset.brixTheme).toBe('kingfisher');
        expect(document.activeElement).toBe(byId(container, 'appearance-theme-kingfisher'));
        fireEvent.keyDown(group, { key: 'ArrowDown' });
        expect(root().dataset.brixTheme).toBe('graphite');
        fireEvent.keyDown(group, { key: 'End' });
        expect(root().dataset.brixTheme).toBe('kingfisher');
        fireEvent.keyDown(group, { key: 'Home' });
        expect(root().dataset.brixTheme).toBe('graphite');
        expect(localStorage.getItem('k.theme')).toBe('graphite');
    });

    // Fails if: the segment stores, reports or rolls back differently from the other layouts.
    it('applies, stores, reports and rolls back as the other layouts do', async () => {
        const failed = new Error('offline');
        const saved: string[] = [];
        const onModeChange = vi.fn();
        const onPersistError = vi.fn();
        const { container } = segment({
            onModeChange,
            onPersistError,
            persist: (change) => {
                saved.push(`${change.value}:${localStorage.getItem('k.mode')}`);
                return Promise.reject(failed);
            },
        });
        await act(async () => {
            click(container, 'appearance-mode-dark');
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(saved).toEqual(['dark:dark']);
        expect(onModeChange.mock.calls).toEqual([['dark']]);
        expect(localStorage.getItem('k.mode')).toBe('light');
        expect(onPersistError.mock.calls[0]?.[0]).toBe(failed);
        cleanup();

        const owned = vi.fn();
        const { container: ownedBox } = segment({ mode: 'light', onModeChange: owned });
        click(ownedBox, 'appearance-mode-system');
        expect(owned.mock.calls).toEqual([['system']]);
        expect(localStorage.getItem('k.mode')).toBe('light');
    });

    // Fails if: a segment with nothing to offer draws an empty radiogroup.
    it('draws no group when there is none to offer', () => {
        const { container } = segment({ themes: [], groups: ['theme'], heading: true });
        expect(container.querySelector('[role="radiogroup"]')).toBeNull();
        expect(container.querySelector('[data-slot="appearance-heading"]')).toBeNull();
    });
});
