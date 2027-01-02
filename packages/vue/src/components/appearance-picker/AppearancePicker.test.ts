import { createHash } from 'node:crypto';
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import {
    applyTableDensity,
    applyTheme,
    applyThemeName,
    initAppearance,
    setAppearanceStorage,
} from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { compile } from 'tailwindcss';
import { defineComponent, h, nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppearancePicker from './AppearancePicker.vue';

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

function mountPicker(
    props: Record<string, unknown> = {},
    options: Record<string, unknown> = {},
): VueWrapper {
    return mount(AppearancePicker, {
        props: { themes: THEMES, storagePrefix: 'k', ...props },
        ...options,
    });
}

/** Opens the popover and returns the picker, attached so that focus is real. */
async function mountOpen(props: Record<string, unknown> = {}): Promise<VueWrapper> {
    const picker = mountPicker({ layout: 'popover', ...props }, { attachTo: document.body });
    await picker.find('[data-testid="appearance-trigger"]').trigger('click');

    return picker;
}

const checked = (picker: VueWrapper, group: string): string[] =>
    picker
        .findAll(`[data-testid^="appearance-${group}-"]`)
        .filter((option) => option.attributes('aria-checked') === 'true')
        .map((option) => option.attributes('data-testid')!);

// Several tests mount with `attachTo: document.body` so that focus is real. Without this,
// each of those leaves its tree in the document and `document.activeElement` carries over
// into the next test — which is exactly the kind of leak the focus assertions below would
// read as a pass.
enableAutoUnmount(afterEach);

beforeEach(clearAppearance);
afterEach(() => {
    vi.unstubAllGlobals();
    setAppearanceStorage(null);
    clearAppearance();
});

describe('AppearancePicker', () => {
    // The test this component was written against.
    it('applies and persists each choice', async () => {
        const picker = mount(AppearancePicker, {
            props: { themes: ['graphite', 'kingfisher'], storagePrefix: 'k' },
        });
        await picker.find('[data-testid="appearance-density-compact"]').trigger('click');
        expect(document.documentElement.dataset.brixTableDensity).toBe('compact');
        expect(localStorage.getItem('k.tableDensity')).toBe('compact');
    });

    describe('the four table density steps', () => {
        const ids = (scope: ParentNode, group: string) =>
            [...scope.querySelectorAll(`[data-testid^="appearance-${group}-"]`)].map((option) =>
                option.getAttribute('data-testid'),
            );

        it('offers the table steps roomiest first, and the page axis its three', () => {
            const picker = mountPicker();

            expect(ids(picker.element, 'density')).toEqual([
                'appearance-density-comfortable',
                'appearance-density-normal',
                'appearance-density-compact',
                'appearance-density-dense',
            ]);
            expect(ids(picker.element, 'page-density')).toEqual([
                'appearance-page-density-normal',
                'appearance-page-density-compact',
                'appearance-page-density-dense',
            ]);
            expect(picker.find('[data-testid="appearance-density-comfortable"]').text()).toBe(
                'Comfortable',
            );
        });

        it('offers the four in the popover layout as well', async () => {
            await mountOpen();

            expect(ids(document, 'density')).toEqual([
                'appearance-density-comfortable',
                'appearance-density-normal',
                'appearance-density-compact',
                'appearance-density-dense',
            ]);
        });

        it('writes comfortable on the document root and remembers it', async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-density-comfortable"]').trigger('click');

            expect(root().getAttribute('data-brix-table-density')).toBe('comfortable');
            expect(localStorage.getItem('k.tableDensity')).toBe('comfortable');
            expect(checked(picker, 'density')).toEqual(['appearance-density-comfortable']);
        });

        it('shows a comfortable already in force', () => {
            root().dataset.brixTableDensity = 'comfortable';

            expect(checked(mountPicker(), 'density')).toEqual(['appearance-density-comfortable']);
        });

        it('names the step from the label contract', () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ appearanceDensityComfortable: 'Roomy' });

                    return () => h(AppearancePicker, { themes: THEMES, storagePrefix: 'k' });
                },
            });

            expect(mount(Host).find('[data-testid="appearance-density-comfortable"]').text()).toBe(
                'Roomy',
            );
        });
    });

    describe('writing through core', () => {
        it('writes the theme NAME under <prefix>.theme, and the attribute', async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-theme-kingfisher"]').trigger('click');

            expect(root().dataset.brixTheme).toBe('kingfisher');
            expect(localStorage.getItem('k.theme')).toBe('kingfisher');
        });

        // The keys cross over: the light/dark preference is `.mode`, never `.theme`.
        it('writes the colour MODE under <prefix>.mode, and leaves .theme alone', async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');

            expect(root().classList.contains('dark')).toBe(true);
            expect(localStorage.getItem('k.mode')).toBe('dark');
            expect(localStorage.getItem('k.theme')).toBeNull();
            expect(root().dataset.brixTheme).toBeUndefined();
        });

        it('stores "system" itself, not the colour it resolves to', async () => {
            const os = stubMatchMedia(true);
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-mode-system"]').trigger('click');

            expect(localStorage.getItem('k.mode')).toBe('system');
            expect(root().classList.contains('dark')).toBe(true);

            os.dispatch(false);
            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('system');

            // Core keeps its OS-scheme listener at module level, where `clearAppearance`
            // cannot reach it. Leaving it attached to a stub that dies with this test
            // would hand the next test that picks 'system' a dead `matches` to read, so
            // this test puts it back by coming off 'system' the way a person would.
            await picker.find('[data-testid="appearance-mode-light"]').trigger('click');
            expect(os.listenerCount()).toBe(0);
            expect(localStorage.getItem('k.mode')).toBe('light');
        });

        it('writes the page axis under <prefix>.pageDensity, separate from the table axis', async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-page-density-dense"]').trigger('click');

            expect(root().dataset.brixPageDensity).toBe('dense');
            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.getItem('k.pageDensity')).toBe('dense');
            expect(localStorage.getItem('k.tableDensity')).toBeNull();
        });

        it('leaves no attribute behind for "normal", which every density rule is keyed off', async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-density-dense"]').trigger('click');
            expect(root().dataset.brixTableDensity).toBe('dense');

            await picker.find('[data-testid="appearance-density-normal"]').trigger('click');
            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.getItem('k.tableDensity')).toBe('normal');
        });

        it('derives the storage keys from the prefix it was given', async () => {
            const picker = mountPicker({ storagePrefix: 'brix' });
            await picker.find('[data-testid="appearance-density-compact"]').trigger('click');

            expect(localStorage.getItem('brix.tableDensity')).toBe('compact');
            expect(localStorage.getItem('k.tableDensity')).toBeNull();
        });

        // The picker writes the key and `initAppearance` reads it at the next boot; the other
        // tests seed or read storage directly, so none of them would notice the two drifting.
        it('stores a table density where initAppearance reads it back on the next load', async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-density-compact"]').trigger('click');
            picker.unmount();
            delete root().dataset.brixTableDensity;

            initAppearance('k');

            expect(root().dataset.brixTableDensity).toBe('compact');
        });

        it('applies the pick even when storage refuses to be written', async () => {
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
                const picker = mountPicker();
                await picker.find('[data-testid="appearance-density-compact"]').trigger('click');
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

            const picker = mountPicker();

            expect(checked(picker, 'theme')).toEqual(['appearance-theme-kingfisher']);
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-dark']);
            expect(checked(picker, 'density')).toEqual(['appearance-density-dense']);
            expect(checked(picker, 'page-density')).toEqual(['appearance-page-density-compact']);
        });

        it('shows "system" when that is the stored preference, whatever colour it resolved to', () => {
            localStorage.setItem('k.mode', 'system');

            expect(checked(mountPicker(), 'mode')).toEqual(['appearance-mode-system']);
        });

        // Fails if: a page that follows the system by its default mode, with nothing stored, shows
        // the colour the system resolved to, which reads as a choice pinned to it.
        it.each([false, true])('shows "system" while a default follows it (dark: %s)', (dark) => {
            const os = stubMatchMedia(dark);
            initAppearance('k', 'graphite', THEMES, { defaultMode: 'system' });
            expect(checked(mountPicker(), 'mode')).toEqual(['appearance-mode-system']);

            initAppearance('k', 'graphite', THEMES, { defaultMode: 'light' });
            expect(os.listenerCount()).toBe(0);
            expect(checked(mountPicker(), 'mode')).toEqual(['appearance-mode-light']);
        });

        // Nothing stored: the `dark` class is what is in force, and showing it is honest
        // where showing 'system' would not be.
        it('falls back to the mode the dark class says, not to a default', () => {
            expect(checked(mountPicker(), 'mode')).toEqual(['appearance-mode-light']);

            root().classList.add('dark');
            expect(checked(mountPicker(), 'mode')).toEqual(['appearance-mode-dark']);
        });

        it('ignores an unrecognised stored mode', () => {
            localStorage.setItem('k.mode', 'sepia');
            root().classList.add('dark');

            expect(checked(mountPicker(), 'mode')).toEqual(['appearance-mode-dark']);
        });

        it('falls back to the stored theme name when the document has none applied', () => {
            localStorage.setItem('k.theme', 'kingfisher');

            expect(checked(mountPicker(), 'theme')).toEqual(['appearance-theme-kingfisher']);
        });

        it('falls back to the first theme on offer when nothing is applied or stored', () => {
            expect(checked(mountPicker(), 'theme')).toEqual(['appearance-theme-graphite']);
        });

        // It shows what is in force, which can be a theme this picker does not list.
        it('checks nothing when the applied theme is not on offer, and writes nothing', () => {
            root().dataset.brixTheme = 'noix';

            const picker = mountPicker();

            expect(checked(picker, 'theme')).toEqual([]);
            expect(root().dataset.brixTheme).toBe('noix');
            expect(localStorage.getItem('k.theme')).toBeNull();
        });

        it('reads the live state without writing anything to storage', () => {
            root().dataset.brixTableDensity = 'compact';
            mountPicker();

            expect(localStorage.length).toBe(0);
        });
    });

    // Core announces every change it applies, and a mounted picker follows it. This is
    // the deployment the two layouts exist for: a popover in the application chrome and a
    // rows card on a settings page, neither of which remounts in a single-page
    // application when the other one writes.
    describe('two pickers on one page', () => {
        const Pair = defineComponent({
            setup() {
                return () => [
                    h(AppearancePicker, { themes: THEMES, storagePrefix: 'k' }),
                    h(AppearancePicker, {
                        themes: THEMES,
                        storagePrefix: 'k',
                        layout: 'popover',
                    }),
                ];
            },
        });

        it('follows a change the other one applied', async () => {
            const pair = mount(Pair, { attachTo: document.body });
            // Open the panel, so the popover instance is showing its groups too.
            await pair.find('[data-testid="appearance-trigger"]').trigger('click');
            const rows = pair.get('[data-layout="rows"]');
            const panel = pair.get('[data-testid="appearance-panel"]');

            await rows.get('[data-testid="appearance-density-dense"]').trigger('click');

            expect(
                panel.get('[data-testid="appearance-density-dense"]').attributes('aria-checked'),
            ).toBe('true');
            expect(
                panel.get('[data-testid="appearance-density-normal"]').attributes('aria-checked'),
            ).toBe('false');

            await rows.get('[data-testid="appearance-mode-dark"]').trigger('click');

            expect(
                panel.get('[data-testid="appearance-mode-dark"]').attributes('aria-checked'),
            ).toBe('true');

            await rows.get('[data-testid="appearance-theme-kingfisher"]').trigger('click');

            expect(
                panel.get('[data-testid="appearance-theme-kingfisher"]').attributes('aria-checked'),
            ).toBe('true');
            expect(pair.get('[data-testid="appearance-trigger"]').text()).toBe('Kingfisher');
        });

        it('follows a change applied by something that is not a picker at all', async () => {
            const picker = mountPicker();

            applyTableDensity('compact', 'k.tableDensity');
            applyThemeName('kingfisher', 'k.theme');
            await nextTick();

            expect(checked(picker, 'density')).toEqual(['appearance-density-compact']);
            expect(checked(picker, 'theme')).toEqual(['appearance-theme-kingfisher']);
        });

        // Honest about its reach: this is a smoke test. A picker that forgot to
        // unsubscribe would keep re-reading into refs nobody renders, which raises
        // nothing and shows nothing — so what is asserted here is only that a change
        // after unmount still applies and goes through quietly. The unsubscribe itself is
        // pinned where it is observable, in core's suite ('stops on unsubscribe').
        it('stays quiet about a change that arrives after it is unmounted', async () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const picker = mountPicker();
            picker.unmount();

            applyTableDensity('dense', 'k.tableDensity');
            await nextTick();

            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(error).not.toHaveBeenCalled();
            error.mockRestore();
        });
    });

    describe('the themes it is given', () => {
        // A radiogroup owning no radio is an ARIA violation, and a row whose heading
        // explains an empty box is worse than no row.
        it('leaves the theme group out when nothing is left to offer', () => {
            for (const themes of [[], ['', '   ']]) {
                const picker = mountPicker({ themes });

                expect(
                    picker
                        .findAll('[role="radiogroup"]')
                        .map((group) => group.attributes('aria-label')),
                ).toEqual(['Mode', 'Table density', 'Page density']);
                expect(picker.find('[data-testid="appearance-theme"]').exists()).toBe(false);
                expect(picker.findAll('p').map((line) => line.text())).not.toContain(
                    'The colour palette used across the whole application.',
                );
            }
        });

        it('names the panel on the trigger when there is no theme to name', () => {
            const trigger = mountPicker({ themes: [], layout: 'popover' }).get(
                '[data-testid="appearance-trigger"]',
            );

            // Not "Appearance settings: " with a stranded colon, and no aria-label at
            // all, so the accessible name is the visible word.
            expect(trigger.text()).toBe('Appearance');
            expect(trigger.attributes('aria-label')).toBeUndefined();
        });

        it('trims the names, drops the blanks and offers each one once', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const picker = mountPicker({
                themes: ['graphite', '  ', 'graphite', ' kingfisher '],
            });

            expect(
                picker
                    .findAll('[data-testid^="appearance-theme-"]')
                    .map((option) => option.attributes('data-testid')),
            ).toEqual(['appearance-theme-graphite', 'appearance-theme-kingfisher']);
            // A repeated name would be a repeated `data-testid` and a duplicate v-for key.
            expect(warn).not.toHaveBeenCalled();
            warn.mockRestore();
        });
    });

    describe('labels and theme names', () => {
        it('takes every word from the label contract', () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({
                        appearanceTheme: 'Farbthema',
                        appearanceTableDensityText: 'Wie viel Platz eine Tabellenzeile einnimmt.',
                        appearanceDensityCompact: 'Kompakt',
                    });

                    return () => h(AppearancePicker, { themes: THEMES, storagePrefix: 'k' });
                },
            });
            const text = mount(Host).text();

            expect(text).toContain('Farbthema');
            expect(text).toContain('Wie viel Platz eine Tabellenzeile einnimmt.');
            expect(text).toContain('Kompakt');
        });

        it('ships the English defaults when nothing is provided', () => {
            const text = mountPicker().text();

            expect(text).toContain('Table density');
            expect(text).toContain('How much room each table row takes.');
            expect(text).toContain('Light');
        });

        // A theme name is the consumer's data, so it is derived, not translated.
        it('derives a theme name from the name itself, past the label contract', () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ appearanceTheme: 'Thema' });

                    return () =>
                        h(AppearancePicker, { themes: ['midnight-oil'], storagePrefix: 'k' });
                },
            });

            expect(mount(Host).find('[data-testid="appearance-theme-midnight-oil"]').text()).toBe(
                'Midnight-oil',
            );
        });

        it('paints each theme swatch in the theme it offers, from the role token', () => {
            const swatch = mountPicker()
                .find('[data-testid="appearance-theme-kingfisher"]')
                .find('[data-brix-theme]');

            expect(swatch.attributes('data-brix-theme')).toBe('kingfisher');
            expect(swatch.classes()).toContain('bg-[var(--primary)]');
        });
    });

    describe('the controls', () => {
        it('gives every control the appearance-<group>-<value> test id', () => {
            const ids = mountPicker()
                .findAll('[role="radio"]')
                .map((option) => option.attributes('data-testid'));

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
            const groups = mountPicker().findAll('[role="radiogroup"]');

            expect(groups.map((group) => group.attributes('aria-label'))).toEqual([
                'Theme',
                'Mode',
                'Table density',
                'Page density',
            ]);
        });

        it('marks the unselected options aria-checked="false", not absent', () => {
            const states = mountPicker()
                .findAll('[data-testid^="appearance-density-"]')
                .map((option) => option.attributes('aria-checked'));

            expect(states).toEqual(['false', 'true', 'false', 'false']);
        });

        it('fills the selected segment and mutes the rest', async () => {
            const picker = mountPicker();
            const normal = picker.find('[data-testid="appearance-density-normal"]');
            const dense = picker.find('[data-testid="appearance-density-dense"]');

            expect(normal.classes()).toContain('bg-primary');
            expect(normal.classes()).toContain('text-primary-foreground');
            expect(dense.classes()).toContain('text-muted-foreground');

            await dense.trigger('click');

            expect(dense.classes()).toContain('bg-primary');
            expect(normal.classes()).toContain('text-muted-foreground');
        });

        it('keeps one tab stop per group, on the checked option', async () => {
            const picker = mountPicker();
            const stops = () =>
                picker
                    .findAll('[data-testid^="appearance-density-"]')
                    .map((option) => option.attributes('tabindex'));

            expect(stops()).toEqual(['-1', '0', '-1', '-1']);

            await picker.find('[data-testid="appearance-density-dense"]').trigger('click');

            expect(stops()).toEqual(['-1', '-1', '-1', '0']);
        });

        it('keeps the group reachable when nothing in it is checked', () => {
            root().dataset.brixTheme = 'noix';
            const stops = mountPicker()
                .findAll('[data-testid^="appearance-theme-"]')
                .map((option) => option.attributes('tabindex'));

            expect(stops).toEqual(['0', '-1']);
        });
    });

    describe('the keyboard', () => {
        it('moves the selection with the arrow keys, and wraps', async () => {
            const picker = mountPicker({}, { attachTo: document.body });
            const group = picker.find('[data-testid="appearance-density"]');

            await group.trigger('keydown', { key: 'ArrowRight' });
            expect(root().dataset.brixTableDensity).toBe('compact');
            expect(document.activeElement).toBe(
                picker.find('[data-testid="appearance-density-compact"]').element,
            );

            await group.trigger('keydown', { key: 'ArrowRight' });
            await group.trigger('keydown', { key: 'ArrowRight' });
            await group.trigger('keydown', { key: 'ArrowRight' });
            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.getItem('k.tableDensity')).toBe('normal');

            await group.trigger('keydown', { key: 'ArrowLeft' });
            expect(root().dataset.brixTableDensity).toBe('comfortable');
        });

        it('jumps to the ends with Home and End', async () => {
            const picker = mountPicker();
            const group = picker.find('[data-testid="appearance-page-density"]');

            await group.trigger('keydown', { key: 'End' });
            expect(root().dataset.brixPageDensity).toBe('dense');

            await group.trigger('keydown', { key: 'Home' });
            expect(root().dataset.brixPageDensity).toBeUndefined();
        });

        it('leaves other keys to the page', async () => {
            const picker = mountPicker();
            await picker
                .find('[data-testid="appearance-density"]')
                .trigger('keydown', { key: 'Tab' });

            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(localStorage.length).toBe(0);
        });
    });

    describe('the layouts', () => {
        it('is the rows layout unless asked otherwise', () => {
            const picker = mountPicker();

            expect(picker.attributes('data-layout')).toBe('rows');
            expect(picker.find('[data-testid="appearance-trigger"]').exists()).toBe(false);
            expect(picker.findAll('[role="radiogroup"]')).toHaveLength(4);
        });

        // A comment between the two layout branches would make the root a fragment, and a
        // fragment root drops every attribute a consumer passes with only a dev warning.
        it('has one root element in every layout, which takes what a consumer passes', () => {
            for (const layout of ['rows', 'popover', 'segment']) {
                const picker = mountPicker(
                    { layout, groups: ['mode'] },
                    { attrs: { id: 'look', class: 'mt-4' } },
                );

                expect(picker.attributes('data-layout')).toBe(layout);
                expect(picker.attributes('id')).toBe('look');
                expect(picker.classes()).toContain('mt-4');
            }
        });

        it('explains every row in the rows layout', () => {
            const picker = mountPicker();

            expect(picker.findAll('p').map((line) => line.text())).toEqual([
                'The colour palette used across the whole application.',
                'Follow the system setting, or pin light or dark.',
                'How much room each table row takes.',
                'How tightly record and form pages are packed.',
            ]);
        });

        it('shows only the trigger in the popover layout, naming the current theme', () => {
            root().dataset.brixTheme = 'kingfisher';
            const picker = mountPicker({ layout: 'popover' });
            const trigger = picker.find('[data-testid="appearance-trigger"]');

            expect(trigger.text()).toBe('Kingfisher');
            // The visible text is the theme name, so the accessible name has to contain
            // it (WCAG 2.5.3) — hence a template, not a plain name.
            expect(trigger.attributes('aria-label')).toBe('Appearance settings: Kingfisher');
            expect(trigger.attributes('aria-label')).toContain(trigger.text());
            expect(trigger.attributes('aria-haspopup')).toBe('dialog');
            expect(trigger.attributes('aria-expanded')).toBe('false');
            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
        });

        it('opens a named panel with the same four groups, densities under one heading', async () => {
            const picker = await mountOpen();
            const panel = picker.find('[data-testid="appearance-panel"]');

            expect(panel.attributes('role')).toBe('dialog');
            expect(panel.attributes('aria-label')).toBe('Appearance');
            expect(
                picker.find('[data-testid="appearance-trigger"]').attributes('aria-expanded'),
            ).toBe('true');
            expect(panel.findAll('[role="radiogroup"]')).toHaveLength(4);
            expect(panel.text()).toContain('Density');
            expect(panel.text()).toContain('Tables');
            expect(panel.text()).toContain('Pages');
            // The one-line explanations belong to the rows layout.
            expect(panel.text()).not.toContain('How much room each table row takes.');
        });

        it('applies a pick made in the panel', async () => {
            const picker = await mountOpen();
            await picker.find('[data-testid="appearance-density-compact"]').trigger('click');

            expect(root().dataset.brixTableDensity).toBe('compact');
            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(true);
        });

        it('follows the theme on the trigger as it changes', async () => {
            const picker = await mountOpen();
            await picker.find('[data-testid="appearance-theme-kingfisher"]').trigger('click');

            expect(picker.find('[data-testid="appearance-trigger"]').text()).toBe('Kingfisher');
        });
    });

    // A panel pinned to the trigger's left edge runs off the right of the window when the
    // trigger sits at the right-hand end of a header, which is where an application's
    // appearance control lives — 123px over, and a horizontal scrollbar on the whole
    // document, measured at 1280px. The alignment is therefore a prop, not something a
    // consumer reaches in and overrides.
    describe('the panel alignment', () => {
        it('lines the panel up with the start edge unless asked otherwise', async () => {
            const picker = await mountOpen();
            const panel = picker.get('[data-testid="appearance-panel"]');

            expect(panel.attributes('data-align')).toBe('start');
            expect(panel.classes()).toContain('left-0');
            expect(panel.classes()).not.toContain('right-0');
        });

        it('lines it up with the end edge on align="end"', async () => {
            const picker = mountPicker(
                { layout: 'popover', align: 'end' },
                { attachTo: document.body },
            );
            await picker.find('[data-testid="appearance-trigger"]').trigger('click');
            const panel = picker.get('[data-testid="appearance-panel"]');

            expect(panel.attributes('data-align')).toBe('end');
            expect(panel.classes()).toContain('right-0');
            expect(panel.classes()).not.toContain('left-0');
        });
    });

    // A `full` group splits its row evenly, so each option gets the same width whatever
    // its label needs. In the panel that is 73px, and a glyph plus its gap took 18 of
    // them — enough to leave "Compact" rendered as "Comp…" at every window size, which
    // tells a reader nothing if they do not already know the three steps.
    describe('the density labels', () => {
        it('draws no glyph in the panel density rows, so the words have the room', async () => {
            const picker = await mountOpen();
            const panel = picker.get('[data-testid="appearance-panel"]');
            const glyphs = (group: string) =>
                panel.get(`[data-testid="appearance-${group}"]`).findAll('svg').length;

            expect(glyphs('density')).toBe(0);
            expect(glyphs('page-density')).toBe(0);
            // The mode glyphs are three different pictures and stay.
            expect(glyphs('mode')).toBeGreaterThan(0);
            expect(panel.get('[data-testid="appearance-density-compact"]').text()).toBe('Compact');
        });

        it('keeps them in the rows layout, which has the room', () => {
            const picker = mountPicker();

            expect(
                picker.get('[data-testid="appearance-density"]').findAll('svg').length,
            ).toBeGreaterThan(0);
        });

        // Three theme names side by side are wider than a settings card on a 375px
        // screen. Wrapping keeps every label whole; `w-fit` alone pushed the page out to
        // 403px and gave it a horizontal scrollbar.
        it('wraps a group that does not fit rather than pushing the page sideways', () => {
            const picker = mountPicker();

            expect(picker.get('[data-testid="appearance-theme"]').classes()).toContain('flex-wrap');
        });
    });

    // The last 18 pixels the theme names needed. The selected segment is already filled,
    // and `aria-checked` carries the same fact to assistive technology, so the check in
    // the panel was a third telling of it — and it was the one costing "Kingfisher" its
    // last three letters.
    describe('the selected theme', () => {
        const checkMarks = (scope: ReturnType<VueWrapper['get']>) =>
            scope.findAll('[data-testid^="appearance-theme-"] svg').length;

        it('is told by the fill alone in the panel, with no check beside the name', async () => {
            root().dataset.brixTheme = 'kingfisher';
            const picker = await mountOpen();
            const panel = picker.get('[data-testid="appearance-panel"]');

            expect(checkMarks(panel)).toBe(0);
            expect(panel.get('[data-testid="appearance-theme-kingfisher"]').text()).toBe(
                'Kingfisher',
            );
            // Dropping the picture must not drop the fact: both signals that remain are
            // still there.
            expect(
                panel.get('[data-testid="appearance-theme-kingfisher"]').attributes('aria-checked'),
            ).toBe('true');
            expect(panel.get('[data-testid="appearance-theme-kingfisher"]').classes()).toContain(
                'font-semibold',
            );
        });

        it('keeps its check in the rows layout, which has the room', () => {
            root().dataset.brixTheme = 'kingfisher';
            const picker = mountPicker();

            expect(checkMarks(picker.get('[data-testid="appearance-theme"]'))).toBeGreaterThan(0);
        });
    });

    describe('the popover', () => {
        it('closes on a second press of the trigger', async () => {
            const picker = await mountOpen();
            await picker.find('[data-testid="appearance-trigger"]').trigger('click');

            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
        });

        it('closes on Escape and gives focus back to the trigger', async () => {
            const picker = await mountOpen();
            const option = picker.find('[data-testid="appearance-theme-graphite"]');
            (option.element as HTMLElement).focus();

            await option.trigger('keydown', { key: 'Escape' });

            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
            expect(document.activeElement).toBe(
                picker.find('[data-testid="appearance-trigger"]').element,
            );
        });

        it('closes on a press outside', async () => {
            const picker = await mountOpen();
            document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
            await nextTick();

            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
        });

        // jsdom does not perform the browser's own focus-on-mousedown, so the order is
        // modelled by hand, and in the real order: `pointerdown` first, which is where
        // this component listens, and the focus move after it. The assertion between the
        // two is the one that bites — a close that grabbed focus would be holding it.
        it('keeps focus where the outside press landed', async () => {
            const picker = await mountOpen();
            const outside = document.createElement('button');
            document.body.append(outside);

            outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
            expect(document.activeElement).toBe(document.body);

            outside.focus();
            await nextTick();

            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });

        // The real order needs no modelling here: the press lands on something that takes
        // no focus, so focus is still inside the panel when `pointerdown` arrives and the
        // panel is about to be removed from under it. The trigger is where focus belongs.
        it('rescues focus from the panel it closes', async () => {
            const picker = await mountOpen();
            (
                picker.find('[data-testid="appearance-theme-graphite"]').element as HTMLElement
            ).focus();

            document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
            await nextTick();

            expect(document.activeElement).toBe(
                picker.find('[data-testid="appearance-trigger"]').element,
            );
        });

        it('keeps the Escape that closed it from reaching an enclosing dialog', async () => {
            const outer = vi.fn();
            const Host = defineComponent({
                setup() {
                    return () =>
                        h('div', { onKeydown: outer }, [
                            h(AppearancePicker, {
                                themes: THEMES,
                                storagePrefix: 'k',
                                layout: 'popover',
                            }),
                        ]);
                },
            });
            const host = mount(Host, { attachTo: document.body });
            const trigger = host.get('[data-testid="appearance-trigger"]');

            await trigger.trigger('click');
            await trigger.trigger('keydown', { key: 'Escape' });

            expect(host.find('[data-testid="appearance-panel"]').exists()).toBe(false);
            expect(outer).not.toHaveBeenCalled();

            // A closed picker has no business swallowing Escape.
            await trigger.trigger('keydown', { key: 'Escape' });

            expect(outer).toHaveBeenCalledTimes(1);
        });

        it('stays open for a press inside it', async () => {
            const picker = await mountOpen();
            picker
                .find('[data-testid="appearance-panel"]')
                .element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
            await nextTick();

            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(true);
        });

        it('stops listening for outside presses once it is closed', async () => {
            const picker = await mountOpen();
            const add = vi.spyOn(document, 'addEventListener');
            const remove = vi.spyOn(document, 'removeEventListener');

            await picker.find('[data-testid="appearance-trigger"]').trigger('click');
            expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);

            // And a press after closing cannot reach a stale handler that re-closes or
            // reopens anything.
            document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
            await nextTick();
            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
            add.mockRestore();
            remove.mockRestore();
        });

        it('takes its listener with it when unmounted while open', async () => {
            const remove = vi.spyOn(document, 'removeEventListener');
            const picker = await mountOpen();
            picker.unmount();

            expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
            remove.mockRestore();
        });
    });

    describe("a consumer's attributes and handlers", () => {
        it("runs a consumer's keydown handler before the popover closes on Escape", async () => {
            const log: string[] = [];
            const picker = mountPicker(
                { layout: 'popover' },
                {
                    attachTo: document.body,
                    attrs: {
                        onKeydown: (event: KeyboardEvent) =>
                            log.push(
                                `${event.key}:${picker.find('[data-testid="appearance-panel"]').exists()}`,
                            ),
                    },
                },
            );
            await picker.find('[data-testid="appearance-trigger"]').trigger('click');

            await picker.get('[data-layout="popover"]').trigger('keydown', { key: 'Escape' });

            // The panel was still open when the consumer's handler ran, and is shut after it.
            expect(log).toEqual(['Escape:true']);
            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
        });

        it('lets a consumer id and listener reach the root of either layout', async () => {
            for (const layout of ['popover', 'rows']) {
                const clicks: string[] = [];
                const picker = mountPicker(
                    { layout },
                    { attrs: { id: `picker-${layout}`, onClick: () => clicks.push(layout) } },
                );
                expect(picker.attributes('id')).toBe(`picker-${layout}`);
                await picker.trigger('click');
                expect(clicks).toEqual([layout]);
            }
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

    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    describe('models', () => {
        // Fails if: the picker without models stops applying through core and writing storage.
        it("keeps today's picker without models", async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            await picker.find('[data-testid="appearance-theme-kingfisher"]').trigger('click');

            expect(root().classList.contains('dark')).toBe(true);
            expect(root().dataset.brixTheme).toBe('kingfisher');
            expect(localStorage.getItem('k.mode')).toBe('dark');
            expect(localStorage.getItem('k.theme')).toBe('kingfisher');
        });

        it('emits a change uncontrolled too', async () => {
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            await picker.find('[data-testid="appearance-theme-kingfisher"]').trigger('click');
            await picker.find('[data-testid="appearance-density-dense"]').trigger('click');
            await picker.find('[data-testid="appearance-page-density-compact"]').trigger('click');

            expect(picker.emitted('update:mode')).toEqual([['dark']]);
            expect(picker.emitted('update:theme')).toEqual([['kingfisher']]);
            expect(picker.emitted('update:tableDensity')).toEqual([['dense']]);
            expect(picker.emitted('update:pageDensity')).toEqual([['compact']]);
            // Applied before it was told.
            expect(root().classList.contains('dark')).toBe(true);
        });

        it('shows a controlled value and applies nothing', async () => {
            const picker = mountPicker({ mode: 'dark', theme: 'kingfisher' });
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-dark']);
            expect(checked(picker, 'theme')).toEqual(['appearance-theme-kingfisher']);

            await picker.find('[data-testid="appearance-mode-light"]').trigger('click');
            await picker.find('[data-testid="appearance-theme-graphite"]').trigger('click');

            expect(picker.emitted('update:mode')).toEqual([['light']]);
            expect(picker.emitted('update:theme')).toEqual([['graphite']]);
            expect(root().classList.contains('dark')).toBe(false);
            expect(root().dataset.brixTheme).toBeUndefined();
            expect(localStorage.getItem('k.mode')).toBeNull();
            // Still the handed value, until the owner hands another.
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-dark']);

            await picker.setProps({ mode: 'light' });
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-light']);
        });

        it('controls one group and leaves the others to the document', async () => {
            const picker = mountPicker({ mode: 'dark' });
            await picker.find('[data-testid="appearance-density-dense"]').trigger('click');

            expect(root().dataset.brixTableDensity).toBe('dense');
            expect(checked(picker, 'density')).toEqual(['appearance-density-dense']);
        });

        // A `null` model is a value not loaded yet: the group is the document's until one is
        // handed, for what it shows and for what a pick does alike.
        it('counts a null model as not given', async () => {
            root().classList.add('dark');
            const picker = mountPicker({ mode: null });
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-dark']);

            await picker.find('[data-testid="appearance-mode-light"]').trigger('click');
            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('light');
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-light']);
            expect(picker.emitted('update:mode')).toEqual([['light']]);
        });

        it('moves a controlled value with the arrow keys and still applies nothing', async () => {
            const picker = mountPicker({ mode: 'light' }, { attachTo: document.body });
            await picker
                .find('[data-testid="appearance-mode"]')
                .trigger('keydown', { key: 'ArrowRight' });

            expect(picker.emitted('update:mode')).toEqual([['dark']]);
            expect(root().classList.contains('dark')).toBe(false);
        });
    });

    describe('persist', () => {
        it('calls persist after applying', async () => {
            const seen: { dark: boolean; change: unknown }[] = [];
            const persist = vi.fn((change: unknown) => {
                seen.push({ dark: root().classList.contains('dark'), change });
            });
            const picker = mountPicker({ persist });
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');

            expect(seen).toEqual([
                { dark: true, change: { group: 'mode', value: 'dark', previous: 'light' } },
            ]);
        });

        it('names each group in the change', async () => {
            const persist = vi.fn();
            root().dataset.brixTheme = 'graphite';
            const picker = mountPicker({ persist });
            await picker.find('[data-testid="appearance-theme-kingfisher"]').trigger('click');
            await picker.find('[data-testid="appearance-density-compact"]').trigger('click');
            await picker.find('[data-testid="appearance-page-density-dense"]').trigger('click');

            expect(persist.mock.calls.map(([change]) => change)).toEqual([
                { group: 'theme', value: 'kingfisher', previous: 'graphite' },
                { group: 'tableDensity', value: 'compact', previous: 'normal' },
                { group: 'pageDensity', value: 'dense', previous: 'normal' },
            ]);
        });

        it('rolls back a rejected persist', async () => {
            const error = new Error('offline');
            const saving = deferred();
            const picker = mountPicker({ persist: () => saving.promise });
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            expect(root().classList.contains('dark')).toBe(true);

            saving.reject(error);
            await flush();

            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('light');
            expect(picker.emitted('persist-error')).toEqual([
                [error, { group: 'mode', value: 'dark', previous: 'light' }],
            ]);
            await nextTick();
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-light']);
        });

        it('rolls back a persist that throws', async () => {
            const error = new Error('no server');
            const picker = mountPicker({
                persist: () => {
                    throw error;
                },
            });
            await picker.find('[data-testid="appearance-density-dense"]').trigger('click');
            await flush();

            expect(root().dataset.brixTableDensity).toBeUndefined();
            expect(picker.emitted('persist-error')?.[0]?.[0]).toBe(error);
        });

        it('rolls back only the latest pick of a group', async () => {
            const first = deferred();
            const second = deferred();
            const pending = [first, second];
            const picker = mountPicker({ persist: () => pending.shift()!.promise });

            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            await picker.find('[data-testid="appearance-mode-system"]').trigger('click');
            second.resolve();
            await flush();
            first.reject(new Error('late'));
            await flush();

            // The later pick stands; the stale rejection is still reported.
            expect(localStorage.getItem('k.mode')).toBe('system');
            expect(picker.emitted('persist-error')).toEqual([
                [expect.any(Error), { group: 'mode', value: 'dark', previous: 'light' }],
            ]);
        });

        it('keeps the picks of other groups out of a rollback', async () => {
            const mode = deferred();
            const persist = vi.fn((change: { group: string }) =>
                change.group === 'mode' ? mode.promise : undefined,
            );
            const picker = mountPicker({ persist });
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            await picker.find('[data-testid="appearance-density-dense"]').trigger('click');
            mode.reject(new Error('offline'));
            await flush();

            expect(root().classList.contains('dark')).toBe(false);
            expect(root().dataset.brixTableDensity).toBe('dense');
        });

        // Fails if: the picker re-reads the mode from a storage that answers the old value after
        // a write (a server snapshot), and checks Light on a dark page.
        it('shows the picked mode with a storage that reads back late', async () => {
            setAppearanceStorage({ read: () => 'light', write: () => Promise.resolve() });
            const picker = mountPicker();
            await picker.find('[data-testid="appearance-mode-system"]').trigger('click');
            await flush();

            expect(checked(picker, 'mode')).toEqual(['appearance-mode-system']);
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            await flush();
            expect(checked(picker, 'mode')).toEqual(['appearance-mode-dark']);
        });

        // Fails if: localStorage refuses the write (a full quota) while it still reads the old
        // mode, and the picker checks Light on a page drawn dark.
        it('shows the picked mode when localStorage refuses the write', async () => {
            localStorage.setItem('k.mode', 'light');
            const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new DOMException('full', 'QuotaExceededError');
            });
            try {
                const picker = mountPicker();
                await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
                await flush();

                expect(root().classList.contains('dark')).toBe(true);
                expect(checked(picker, 'mode')).toEqual(['appearance-mode-dark']);
            } finally {
                setItem.mockRestore();
                // A write that succeeds hands the key back to localStorage for the next case.
                applyTheme('light', 'k.mode');
            }
        });

        // After unmount the rollback still happens (the unsaved choice must not stay applied),
        // and nothing is called back into the picker that is gone, in both packages.
        it('rolls back after unmount and reports nothing', async () => {
            const saving = deferred();
            const onPersistError = vi.fn();
            const picker = mountPicker({ persist: () => saving.promise, onPersistError });
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            picker.unmount();

            saving.reject(new Error('offline'));
            await flush();

            expect(root().classList.contains('dark')).toBe(false);
            expect(localStorage.getItem('k.mode')).toBe('light');
            expect(onPersistError).not.toHaveBeenCalled();
        });

        it('never persists a controlled pick', async () => {
            const persist = vi.fn();
            const picker = mountPicker({ mode: 'light', persist });
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');

            expect(persist).not.toHaveBeenCalled();
            expect(root().classList.contains('dark')).toBe(false);
        });
    });

    describe('disabled', () => {
        it('disables every option', () => {
            const picker = mountPicker({ disabled: true });
            const options = picker.findAll('[role="radio"]');
            expect(options.length).toBe(12);
            for (const option of options) {
                expect(option.attributes('disabled')).toBeDefined();
                // The recipe's fade, from Button's own class string.
                expect(option.classes()).toContain('disabled:opacity-50');
            }
        });

        it('applies nothing while disabled', async () => {
            const picker = mountPicker({ disabled: true }, { attachTo: document.body });
            await picker.find('[data-testid="appearance-mode-dark"]').trigger('click');
            await picker
                .find('[data-testid="appearance-mode"]')
                .trigger('keydown', { key: 'ArrowRight' });

            expect(root().classList.contains('dark')).toBe(false);
            expect(picker.emitted('update:mode')).toBeUndefined();
        });

        it('announces the reason', () => {
            const picker = mountPicker({ disabled: true, disabledReason: 'Set by the manager' });
            const reason = picker.get('[data-slot="appearance-disabled-reason"]');
            expect(reason.text()).toBe('Set by the manager');
            // The reason was an `sr-only` element; it is the visible note's text now.
            expect(reason.classes()).toEqual([]);
            const id = reason.attributes('id')!;
            const groups = picker.findAll('[role="radiogroup"]');
            expect(groups.length).toBe(4);
            for (const group of groups) expect(group.attributes('aria-describedby')).toBe(id);
        });

        it('names no reason while enabled or without one', () => {
            for (const props of [{ disabledReason: 'Set by the manager' }, { disabled: true }]) {
                const picker = mountPicker(props);
                expect(picker.find('[data-slot="appearance-disabled-reason"]').exists()).toBe(
                    false,
                );
                for (const group of picker.findAll('[role="radiogroup"]')) {
                    expect(group.attributes('aria-describedby')).toBeUndefined();
                }
            }
        });

        it('opens the popover while disabled', async () => {
            const picker = mountPicker(
                { layout: 'popover', disabled: true, disabledReason: 'Set by the manager' },
                { attachTo: document.body },
            );
            const trigger = picker.get('[data-testid="appearance-trigger"]');
            expect(trigger.attributes('disabled')).toBeUndefined();
            await trigger.trigger('click');

            expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(true);
            const id = picker.get('[data-slot="appearance-disabled-reason"]').attributes('id');
            for (const group of picker.findAll('[role="radiogroup"]')) {
                expect(group.attributes('aria-describedby')).toBe(id);
            }
        });
    });

    describe('groups', () => {
        it('draws only the groups asked for', () => {
            const picker = mountPicker({ groups: ['mode'] });
            expect(picker.find('[data-testid="appearance-mode"]').exists()).toBe(true);
            expect(picker.find('[data-testid="appearance-theme"]').exists()).toBe(false);
            expect(picker.find('[data-testid="appearance-density"]').exists()).toBe(false);
            expect(picker.find('[data-testid="appearance-page-density"]').exists()).toBe(false);
        });

        it("keeps the picker's own order, not the array's", () => {
            const picker = mountPicker({ groups: ['pageDensity', 'theme'] });
            expect(
                picker
                    .findAll('[role="radiogroup"]')
                    .map((group) => group.attributes('data-testid')),
            ).toEqual(['appearance-theme', 'appearance-page-density']);
        });

        // Fails if: a popover that offers no theme still names one on its trigger.
        it('names no theme on the trigger without the theme group', () => {
            root().dataset.brixTheme = 'kingfisher';
            const trigger = mountPicker({ layout: 'popover', groups: ['mode'] }).get(
                '[data-testid="appearance-trigger"]',
            );
            expect(trigger.text()).toBe('Appearance');
            expect(trigger.attributes('aria-label')).toBeUndefined();
        });

        it('keeps the density heading while one axis is drawn', async () => {
            const picker = mountPicker(
                { layout: 'popover', groups: ['tableDensity'] },
                { attachTo: document.body },
            );
            await picker.find('[data-testid="appearance-trigger"]').trigger('click');
            const panel = picker.get('[data-testid="appearance-panel"]');

            expect(panel.text()).toContain('Density');
            expect(panel.find('[data-testid="appearance-density"]').exists()).toBe(true);
            expect(panel.find('[data-testid="appearance-page-density"]').exists()).toBe(false);
            expect(panel.find('[data-testid="appearance-mode"]').exists()).toBe(false);
        });

        it('drops the density heading with both axes', async () => {
            const picker = mountPicker(
                { layout: 'popover', groups: ['theme', 'mode'] },
                { attachTo: document.body },
            );
            await picker.find('[data-testid="appearance-trigger"]').trigger('click');

            expect(picker.get('[data-testid="appearance-panel"]').text()).not.toContain('Density');
        });
    });

    describe('portal', () => {
        it('keeps the panel in place without portal', async () => {
            const picker = await mountOpen();
            const panel = picker.get('[data-testid="appearance-panel"]').element;
            expect(picker.element.contains(panel)).toBe(true);
            expect(panel.parentElement).toBe(picker.element);
        });

        it('teleports the panel with portal', async () => {
            const picker = mountPicker(
                { layout: 'popover', portal: true },
                { attachTo: document.body },
            );
            const trigger = picker.get('[data-testid="appearance-trigger"]');
            await trigger.trigger('click');
            await flush();

            const panel = document.querySelector<HTMLElement>('[data-testid="appearance-panel"]');
            expect(panel).not.toBeNull();
            expect(picker.element.contains(panel)).toBe(false);
            expect(document.body.contains(panel)).toBe(true);
            expect(panel!.querySelector('[data-testid="appearance-mode"]')).not.toBeNull();
            // The picker's own look, carried onto the shell's panel.
            expect(panel!.className).toContain('w-85');
            expect(panel!.className).toContain('rounded-xl');
            expect(trigger.attributes('aria-expanded')).toBe('true');

            panel!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flush();

            expect(document.querySelector('[data-testid="appearance-panel"]')).toBeNull();
            expect(document.activeElement).toBe(trigger.element);
        });

        it('applies a pick made in the teleported panel', async () => {
            const picker = mountPicker(
                { layout: 'popover', portal: true },
                { attachTo: document.body },
            );
            await picker.get('[data-testid="appearance-trigger"]').trigger('click');
            await flush();
            document.querySelector<HTMLElement>('[data-testid="appearance-mode-dark"]')!.click();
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
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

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
    it('draws the table density as two columns in the panel drawn in place', async () => {
        const picker = await mountOpen();
        expectGridOnTablesOnly(picker.get('[data-testid="appearance-panel"]').element);
    });

    // Fails if: the teleported panel draws the table density as one row, or another group as a
    // grid.
    it('draws the table density as two columns in the teleported panel', async () => {
        const picker = mountPicker(
            { layout: 'popover', portal: true },
            { attachTo: document.body },
        );
        await picker.get('[data-testid="appearance-trigger"]').trigger('click');
        await flush();
        const panel = document.querySelector<HTMLElement>('[data-testid="appearance-panel"]')!;
        expectGridOnTablesOnly(panel);
    });

    // Fails if: the rows layout's table density takes the grid.
    it('leaves every group of the rows layout a row', () => {
        const picker = mountPicker();
        for (const classes of Object.values(groupClasses(picker.element))) {
            expect(classes).toContain('flex');
            expect(classes).not.toContain('grid');
        }
    });

    // Fails if: the grid is inferred from four options rather than asked for by the table axis.
    it('keeps a theme group of four a single row in the panel', async () => {
        const picker = mountPicker(
            { layout: 'popover', themes: ['graphite', 'kingfisher', 'noix', 'harbor'] },
            { attachTo: document.body },
        );
        await picker.get('[data-testid="appearance-trigger"]').trigger('click');
        const theme = picker.get('[data-testid="appearance-theme"]');

        expect(theme.findAll('[role="radio"]')).toHaveLength(4);
        expect(theme.classes()).toContain('flex');
        expect(theme.classes()).not.toContain('grid');
        expect(theme.classes()).not.toContain('grid-cols-2');
    });

    // Fails if: the grid changes the keys: ArrowDown is still the next option, in order.
    it('keeps the keys linear in the grid', async () => {
        const picker = await mountOpen();
        const group = picker.get('[data-testid="appearance-density"]');
        await picker.get('[data-testid="appearance-density-comfortable"]').trigger('click');

        await group.trigger('keydown', { key: 'ArrowDown' });
        expect(checked(picker, 'density')).toEqual(['appearance-density-normal']);
        expect(document.activeElement).toBe(
            picker.get('[data-testid="appearance-density-normal"]').element,
        );

        await group.trigger('keydown', { key: 'ArrowDown' });
        expect(root().dataset.brixTableDensity).toBe('compact');
        await group.trigger('keydown', { key: 'ArrowUp' });
        expect(checked(picker, 'density')).toEqual(['appearance-density-normal']);
        await group.trigger('keydown', { key: 'End' });
        expect(root().dataset.brixTableDensity).toBe('dense');
        await group.trigger('keydown', { key: 'ArrowRight' });
        expect(root().dataset.brixTableDensity).toBe('comfortable');
    });

    // Fails if: the grid changes what a disabled picker draws or does.
    it('keeps the grid disabled as before', async () => {
        const picker = mountPicker(
            { layout: 'popover', disabled: true, disabledReason: 'Set by the manager' },
            { attachTo: document.body },
        );
        await picker.get('[data-testid="appearance-trigger"]').trigger('click');
        const group = picker.get('[data-testid="appearance-density"]');

        expect(group.classes()).toEqual(expect.arrayContaining(GRID));
        const options = group.findAll('[role="radio"]');
        expect(options).toHaveLength(4);
        for (const option of options) {
            expect(option.attributes('disabled')).toBeDefined();
            expect(option.classes()).toContain('disabled:opacity-50');
        }
        await group.trigger('keydown', { key: 'ArrowDown' });
        expect(root().dataset.brixTableDensity).toBeUndefined();
        expect(picker.emitted('update:tableDensity')).toBeUndefined();
    });
});

// The markup the picker rendered at the commit before the visible reason existed, for six cases
// with no `disabledReason`: the SHA-256 of each case's exact HTML and its length, taken from
// that commit's sources (the HTML runs to 22 kB a case, too long to inline).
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
// Cases 3 to 5 retaken on 2026-12-25, when the trigger's note quoted noix light's new ring: the
// comment's two figures alone, 3.28 to 4.09, as the readable snapshots below show.
// Cases 0 to 2 retaken on 2027-01-02, when the rows layout turned to its own width: the card's
// container and `w-full` and a row's two `sm:` utilities alone, as `rows.txt` shows.
const BASE_MARKUP: [string, number][] = [
    ['5f9ad55830bb11fbf1e6bdd83f55458b50c969a22fee87f287c73e64b60f5d1f', 20807],
    ['ad223012370e4fde913062bbc47766da0612c461c8ce08527960d629e56bdae4', 20951],
    ['6e132bcfb6b47206155bb3f4416a6b9db4aab2328ded9e98c684a05c9c56c22f', 11933],
    ['5a019475087e0afbfeeb70dd08b04648827ca5f97331c0445a47fc4e68e52300', 3632],
    ['329ce57da06d8daca23fa8bb2353ce32ae3edf48089165aeab93b642228c6a9f', 23335],
    ['7d189e28a2230ab2daac56e8a0d928abc8092330ddd056533c442376f71c03e0', 23479],
];

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('the picker without a reason', () => {
    // Fails if: a picker that gives no reason draws anything but the base's markup.
    it('renders the markup it rendered before the note existed', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const [index, { open, ...props }] of BASE_CASES.entries()) {
            clearAppearance();
            const picker = mountPicker(props, { attachTo: document.body });
            if (open) await picker.get('[data-testid="appearance-trigger"]').trigger('click');
            const html = picker.html({ raw: true });
            expect([sha256(html), html.length], `case ${index}`).toEqual(BASE_MARKUP[index]);
            picker.unmount();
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
            const picker = mountPicker(props, { attachTo: document.body });
            if (open) {
                await picker.get('[data-testid="appearance-trigger"]').trigger('click');
                await new Promise((resolve) => setTimeout(resolve, 0));
            }
            // The teleported panel is outside the picker, so the portal reads the whole body.
            const html = props.portal ? document.body.innerHTML : picker.html({ raw: true });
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
    const note = (picker: VueWrapper) => picker.find('[data-slot="appearance-disabled-note"]');
    const describedText = (picker: VueWrapper) =>
        picker
            .findAll('[role="radiogroup"]')
            .map(
                (group) =>
                    document.getElementById(group.attributes('aria-describedby') ?? '')
                        ?.textContent ?? '',
            );

    // Fails if: the reason is not seen, not read first, or fades with the groups.
    it('opens the panel on a focused note above the faded groups', async () => {
        const picker = mountPicker(
            { layout: 'popover', disabled: true, disabledReason: REASON },
            { attachTo: document.body },
        );
        await picker.get('[data-testid="appearance-trigger"]').trigger('click');
        await nextTick();
        const box = note(picker);
        expect(box.exists()).toBe(true);
        expect(box.text()).toBe(REASON);
        expect(box.attributes('tabindex')).toBe('-1');
        expect(box.element).toBe(document.activeElement);
        expect(box.classes()).not.toContain('opacity-50');
        expect(box.classes()).toEqual(expect.arrayContaining(['bg-muted', 'text-foreground']));
        expect(box.find('svg').attributes('aria-hidden')).toBe('true');
        const panel = picker.get('[data-testid="appearance-panel"]').element;
        expect(panel.firstElementChild).toBe(box.element);
        const texts = describedText(picker);
        expect(texts.length).toBe(4);
        expect(texts.every((text) => text === REASON)).toBe(true);
    });

    // Fails if: Escape stops closing the panel while the note holds the focus.
    it('closes on Escape from the note', async () => {
        const picker = mountPicker(
            { layout: 'popover', disabled: true, disabledReason: REASON },
            { attachTo: document.body },
        );
        await picker.get('[data-testid="appearance-trigger"]').trigger('click');
        await nextTick();
        await note(picker).trigger('keydown', { key: 'Escape' });
        expect(picker.find('[data-testid="appearance-panel"]').exists()).toBe(false);
    });

    // Fails if: the rows layout hides the reason, or puts it anywhere but first.
    it('draws the note as the first row of the rows layout', () => {
        const picker = mountPicker(
            { disabled: true, disabledReason: REASON },
            { attachTo: document.body },
        );
        const box = note(picker);
        expect(picker.element.firstElementChild).toBe(box.element);
        // Nothing focuses the rows note, so it is not a focus target.
        expect(box.attributes('tabindex')).toBeUndefined();
        expect(readable(box.element.outerHTML)).toMatchInlineSnapshot(`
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
        expect(box.text()).toBe(REASON);
        expect(box.classes()).not.toContain('opacity-50');
        for (const title of picker.findAll('h3')) {
            expect(title.classes()).not.toContain('opacity-50');
        }
        expect(describedText(picker).every((text) => text === REASON)).toBe(true);
    });

    // Fails if: a disabled picker with no reason is silent, or an enabled one warns.
    it('warns once when disabled comes without a reason', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        warn.mockClear();
        const picker = mountPicker({ disabled: true });
        expect(note(picker).exists()).toBe(false);
        expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
            expect.stringContaining('disabledReason'),
        ]);
        warn.mockClear();
        mountPicker({ disabledReason: REASON });
        mountPicker({ disabled: true, disabledReason: REASON });
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: the teleported panel takes its first focus anywhere but the note.
    it('focuses the note in the teleported panel', async () => {
        const picker = mountPicker(
            { layout: 'popover', portal: true, disabled: true, disabledReason: REASON },
            { attachTo: document.body },
        );
        await picker.get('[data-testid="appearance-trigger"]').trigger('click');
        await flush();
        const box = document.querySelector('[data-slot="appearance-disabled-note"]');
        expect(box?.textContent).toBe(REASON);
        expect(document.activeElement).toBe(box);
    });

    // Fails if: a shut picker loses the hidden reason beside its trigger.
    it('keeps the hidden reason beside the trigger while the panel is shut', () => {
        const picker = mountPicker({ layout: 'popover', disabled: true, disabledReason: REASON });
        const reason = picker.get('[data-slot="appearance-disabled-reason"]');
        expect(reason.classes()).toEqual(['sr-only']);
        expect(note(picker).exists()).toBe(false);
    });
});

describe('themeLabels', () => {
    const LABELS = { graphite: 'Cast iron', ghost: 'Nobody' };

    // Fails if: an option, in either layout, draws the derived name where a label is given.
    it('draws a given label for an option in both layouts and keeps the value', async () => {
        const rows = mountPicker({ themeLabels: LABELS });
        const option = rows.get('[data-testid="appearance-theme-graphite"]');
        expect(option.text()).toBe('Cast iron');
        expect(rows.get('[data-testid="appearance-theme-kingfisher"]').text()).toBe('Kingfisher');
        await option.trigger('click');
        expect(document.documentElement.dataset.brixTheme).toBe('graphite');
        expect(localStorage.getItem('k.theme')).toBe('graphite');

        const panel = await mountOpen({ themeLabels: LABELS });
        expect(panel.get('[data-testid="appearance-theme-graphite"]').text()).toBe('Cast iron');
    });

    // Fails if: the trigger still names the derived theme name.
    it('names the shown theme by its label on the trigger', () => {
        applyThemeName('graphite', 'k.theme');
        const picker = mountPicker({ layout: 'popover', themeLabels: LABELS });
        expect(picker.get('[data-testid="appearance-trigger"]').text()).toContain('Cast iron');
        expect(picker.get('[data-testid="appearance-trigger"]').text()).not.toContain('Graphite');
    });

    // Fails if: an empty or whitespace label is drawn, or an unknown key adds an option.
    it('falls back for an empty label and ignores a key that names no theme', () => {
        const picker = mountPicker({
            themeLabels: { graphite: '', kingfisher: '   ', ghost: 'X' },
        });
        expect(picker.get('[data-testid="appearance-theme-graphite"]').text()).toBe('Graphite');
        expect(picker.get('[data-testid="appearance-theme-kingfisher"]').text()).toBe('Kingfisher');
        expect(picker.find('[data-testid="appearance-theme-ghost"]').exists()).toBe(false);
    });
});

describe('the rows layout', () => {
    // Fails if: the rows follow the window again, so a picker in a narrow column of a wide page
    // squeezes its text; the container is queried by the element that declares it, which no
    // browser resolves; the text loses its floor; or another layout becomes this container.
    it("stacks a row by the picker's own width, and only in the rows layout", () => {
        const page = mount(AppearancePicker, { props: { themes: THEMES, storagePrefix: 'k' } });
        expect(page.classes()).toEqual(
            expect.arrayContaining(['@container/appearance-rows', 'w-full']),
        );
        const rows = [...page.element.children];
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
        for (const layout of ['popover', 'segment'] as const) {
            const other = mount(AppearancePicker, {
                props: { themes: THEMES, storagePrefix: 'k', layout, groups: ['mode'] },
            });
            expect(other.html()).not.toContain('appearance-rows');
        }
    });
});

describe('the segment layout', () => {
    const REASON = 'Your workshop sets the mode for every account.';
    const segment = (props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) =>
        mountPicker({ layout: 'segment', groups: ['mode'], ...props }, options);
    // A spy that is already in place is handed back with its calls, so it is cleared here.
    const quiet = () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        warn.mockClear();
        return warn;
    };
    afterEach(() => vi.restoreAllMocks());

    // Fails if: the segment draws a card, a description or more than the one group.
    it('draws one group alone, in a container at its full width', () => {
        const warn = quiet();
        const picker = segment();
        expect(picker.attributes('data-slot')).toBe('appearance-picker');
        expect(picker.attributes('data-layout')).toBe('segment');
        expect(picker.classes()).toEqual(['@container/appearance', 'w-full']);
        expect(picker.findAll('[role="radiogroup"]')).toHaveLength(1);
        expect(picker.find('[data-testid="appearance-mode"]').exists()).toBe(true);
        expect(picker.find('p').exists()).toBe(false);
        expect(picker.find('[data-testid="appearance-trigger"]').exists()).toBe(false);
        expect(picker.find('[data-slot="appearance-heading"]').exists()).toBe(false);
        expect(picker.get('[role="radiogroup"]').classes()).not.toContain('w-fit');
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: more than one group is drawn, the wrong one is, or the warning is missing or
    // repeated.
    it('draws the first group in its own order and warns once', () => {
        const warn = quiet();
        const picker = segment({ groups: ['pageDensity', 'mode'] });
        expect(
            picker.findAll('[role="radiogroup"]').map((group) => group.attributes('data-testid')),
        ).toEqual(['appearance-mode']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`layout="segment"` draws one group');

        warn.mockClear();
        const all = mountPicker({ layout: 'segment' });
        expect(
            all.findAll('[role="radiogroup"]').map((group) => group.attributes('data-testid')),
        ).toEqual(['appearance-theme']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('names 4');
    });

    // Fails if: the group loses its name, or is named twice with the heading drawn.
    it('names the group by its title, or by the heading it draws', () => {
        const bare = segment().get('[role="radiogroup"]');
        expect(bare.attributes('aria-label')).toBe('Mode');
        expect(bare.attributes('aria-labelledby')).toBeUndefined();

        const picker = segment({ heading: true }, { attachTo: document.body });
        const heading = picker.get('[data-slot="appearance-heading"]');
        const group = picker.get('[role="radiogroup"]');
        expect(heading.text()).toBe('Mode');
        expect(heading.classes()).toEqual(
            expect.arrayContaining(['uppercase', 'text-xs', 'font-semibold', 'mb-2']),
        );
        expect(group.attributes('aria-label')).toBeUndefined();
        expect(document.getElementById(group.attributes('aria-labelledby')!)).toBe(heading.element);
        expect(picker.element.firstElementChild).toBe(heading.element);
    });

    // Fails if: `heading` reaches another layout.
    it('ignores heading in the other layouts', () => {
        const rows = mountPicker({ heading: true, groups: ['mode'] });
        expect(rows.find('[data-slot="appearance-heading"]').exists()).toBe(false);
        expect(rows.get('[role="radiogroup"]').attributes('aria-label')).toBe('Mode');
    });

    // Fails if: the reason is not above the segment, is focusable, or is not what names it.
    it('draws the reason above the segment, never focused, and describes the group', async () => {
        const picker = segment(
            { disabled: true, disabledReason: REASON, heading: true },
            { attachTo: document.body },
        );
        await nextTick();
        const note = picker.get('[data-slot="appearance-disabled-note"]');
        const group = picker.get('[role="radiogroup"]');
        expect(note.text()).toBe(REASON);
        expect(note.attributes('tabindex')).toBeUndefined();
        expect(note.classes()).toEqual(
            expect.arrayContaining(['bg-muted', 'text-foreground', 'rounded-lg', 'mb-2']),
        );
        expect(document.activeElement).not.toBe(note.element);
        expect(note.element.nextElementSibling).toBe(group.element);
        expect(document.getElementById(group.attributes('aria-describedby')!)?.textContent).toBe(
            REASON,
        );
        for (const option of group.findAll('[role="radio"]')) {
            expect(option.attributes('disabled')).toBeDefined();
        }
        await group.get('[data-testid="appearance-mode-dark"]').trigger('click');
        expect(localStorage.length).toBe(0);
    });

    // Fails if: the options lose the record's strings, or the glyph's threshold.
    it('shares the width at px-1 and drops the mode glyphs below 14.25rem', () => {
        const picker = segment();
        for (const option of picker.findAll('[role="radio"]')) {
            expect(option.classes()).toEqual(
                expect.arrayContaining(['min-w-0', 'flex-1', 'px-1', 'text-xs', 'h-7']),
            );
            expect(option.classes()).not.toContain('px-2');
            expect(option.get('svg').classes()).toEqual(['@max-[14.25rem]/appearance:hidden']);
            expect(option.classes().some((name) => name.includes('17.5rem'))).toBe(false);
        }
        expect(picker.get('[role="radiogroup"]').classes()).not.toContain(
            '@max-[17.5rem]/appearance:flex-col',
        );
    });

    // Fails if: the theme group does not stack below 17.5rem, or loses its swatches.
    it('stacks the theme group below 17.5rem and keeps the swatches', () => {
        const picker = segment({ groups: ['theme'] });
        const group = picker.get('[role="radiogroup"]');
        expect(group.classes()).toContain('@max-[17.5rem]/appearance:flex-col');
        for (const option of group.findAll('[role="radio"]')) {
            expect(option.classes()).toEqual(
                expect.arrayContaining([
                    'min-w-0',
                    'flex-1',
                    'px-1',
                    '@max-[17.5rem]/appearance:flex-none',
                    '@max-[17.5rem]/appearance:justify-start',
                    '@max-[17.5rem]/appearance:px-2',
                ]),
            );
            expect(option.find('[data-brix-theme]').exists()).toBe(true);
        }
        // No check beside the selected name: the room goes to the name.
        expect(group.findAll('svg')).toHaveLength(0);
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
    it('moves the selection with the arrow keys, wrapping, and jumps with Home and End', async () => {
        const picker = segment({ groups: ['theme'] }, { attachTo: document.body });
        const group = picker.get('[role="radiogroup"]');
        applyThemeName('graphite', 'k.theme');
        await nextTick();

        await group.trigger('keydown', { key: 'ArrowDown' });
        expect(root().dataset.brixTheme).toBe('kingfisher');
        expect(document.activeElement).toBe(
            picker.get('[data-testid="appearance-theme-kingfisher"]').element,
        );
        await group.trigger('keydown', { key: 'ArrowDown' });
        expect(root().dataset.brixTheme).toBe('graphite');
        await group.trigger('keydown', { key: 'End' });
        expect(root().dataset.brixTheme).toBe('kingfisher');
        await group.trigger('keydown', { key: 'Home' });
        expect(root().dataset.brixTheme).toBe('graphite');
        expect(localStorage.getItem('k.theme')).toBe('graphite');
    });

    // Fails if: the segment stores, emits or rolls back differently from the other layouts.
    it('applies, stores, emits and rolls back as the other layouts do', async () => {
        const failed = new Error('offline');
        const saved: string[] = [];
        const seen = segment({
            persist: (change: { value: string }) => {
                saved.push(`${change.value}:${localStorage.getItem('k.mode')}`);
                return Promise.reject(failed);
            },
        });
        await seen.get('[data-testid="appearance-mode-dark"]').trigger('click');
        expect(saved).toEqual(['dark:dark']);
        expect(seen.emitted('update:mode')).toEqual([['dark']]);
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(localStorage.getItem('k.mode')).toBe('light');
        expect(seen.emitted('persist-error')?.[0]?.[0]).toBe(failed);

        const owned = segment({ mode: 'light' });
        await owned.get('[data-testid="appearance-mode-system"]').trigger('click');
        expect(owned.emitted('update:mode')).toEqual([['system']]);
        expect(localStorage.getItem('k.mode')).toBe('light');
    });

    // Fails if: a segment with nothing to offer draws an empty radiogroup.
    it('draws no group when there is none to offer', () => {
        const picker = segment({ themes: [], groups: ['theme'], heading: true });
        expect(picker.find('[role="radiogroup"]').exists()).toBe(false);
        expect(picker.find('[data-slot="appearance-heading"]').exists()).toBe(false);
    });
});
