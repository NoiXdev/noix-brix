import { provideUiLabels } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import * as barrel from '../../index';
import ResultWindow from './ResultWindow.vue';
import { splitMatches, type ResultSection } from './results';

const sections: ResultSection[] = [
    {
        key: 'records',
        heading: 'Records',
        rows: [
            { id: 'r1', label: 'Frame ready', secondary: 'Order 2041', opens: '/orders/2041' },
            { id: 'r2', label: 'Wheel delivered', secondary: 'Order 2042', opens: '/orders/2042' },
        ],
    },
    { key: 'pages', heading: 'Pages', rows: [{ id: 'p1', label: 'Settings', opens: '/settings' }] },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

async function mountWindow(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
) {
    const wrapper = mount(ResultWindow, {
        props: { open: true, sections, query: '', ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper as unknown as VueWrapper);
    await flushPromises();
    return wrapper;
}

const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    document.body.querySelector<T>(selector);
const qa = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)];
const field = () => q<HTMLInputElement>('[data-slot="input"]')!;
const headings = () => qa('[data-slot="result-heading"]').map((el) => el.textContent?.trim());
const rows = () => qa('[data-slot="result-row"]');
const rowAt = (index: number): HTMLElement => {
    const row = rows()[index];
    if (row === undefined) {
        throw new Error(`no row at ${index}`);
    }
    return row;
};
const selectedRow = () => rows().find((row) => row.getAttribute('aria-selected') === 'true');
const status = () => q('[data-testid="result-status"]');

async function press(key: string) {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
}

describe('ResultWindow', () => {
    describe('sections', () => {
        it('draws a heading per section that has rows, and none for an empty one', async () => {
            await mountWindow({
                sections: [
                    sections[0]!,
                    { key: 'empty', heading: 'Nothing here', rows: [] },
                    sections[1]!,
                ],
            });

            expect(headings()).toEqual(['Records', 'Pages']);
            expect(document.body.textContent).not.toContain('Nothing here');
            expect(rows()).toHaveLength(3);
        });
    });

    describe('selection', () => {
        it('selects the first row to begin with', async () => {
            await mountWindow();
            expect(selectedRow()?.textContent).toContain('Frame ready');
        });

        it('moves with the arrow keys, and wraps at both ends', async () => {
            await mountWindow();

            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Wheel delivered');
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Settings');
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Frame ready');
            await press('ArrowUp');
            expect(selectedRow()?.textContent).toContain('Settings');
        });

        it('names the selected row as the field’s active descendant', async () => {
            await mountWindow();
            await press('ArrowDown');

            expect(selectedRow()?.id).not.toBe('');
            expect(field().getAttribute('aria-activedescendant')).toBe(selectedRow()?.id);
        });

        it('keeps the row that opens the same thing when it moves to another position', async () => {
            const wrapper = await mountWindow();
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Wheel delivered');

            // The target was flat index 1 and is now index 0, under a different row id: an
            // implementation that remembered the position would select `Chain` instead.
            await wrapper.setProps({
                sections: [
                    {
                        key: 'records',
                        heading: 'Records',
                        rows: [
                            { id: 'x2', label: 'Wheel (refreshed)', opens: '/orders/2042' },
                            { id: 'x1', label: 'Chain', opens: '/orders/2099' },
                        ],
                    },
                ],
            });
            await flushPromises();

            expect(selectedRow()?.textContent).toContain('Wheel (refreshed)');
        });

        // Reddened by building the ids from `row.id` and `section.key` again: the duplicate ids and
        // the space then make `aria-activedescendant` resolve to the wrong element or to none.
        describe('with ids that are the consumer’s own', () => {
            const awkward: ResultSection[] = [
                {
                    key: 'people',
                    heading: 'People',
                    rows: [
                        { id: '7', label: 'Seven the person', opens: '/people/7' },
                        { id: 'a b', label: 'Spaced', opens: '/people/ab' },
                    ],
                },
                {
                    key: 'people',
                    heading: 'Orders',
                    rows: [{ id: '7', label: 'Seven the order', opens: '/orders/7' }],
                },
            ];

            it('gives every option and heading a unique id with no whitespace in it', async () => {
                await mountWindow({ sections: awkward });
                const ids = [...rows(), ...qa('[data-slot="result-heading"]')].map((el) => el.id);

                expect(new Set(ids).size).toBe(ids.length);
                expect(ids.every((id) => id !== '' && !/\s/.test(id))).toBe(true);
            });

            it('points the active descendant at the row that is highlighted, in every position', async () => {
                await mountWindow({ sections: awkward });
                for (const expected of [
                    'Seven the person',
                    'Spaced',
                    'Seven the order',
                    'Seven the person',
                ]) {
                    const target = document.getElementById(
                        field().getAttribute('aria-activedescendant') ?? '',
                    );
                    expect(target?.textContent).toContain(expected);
                    expect(target).toBe(selectedRow());
                    await press('ArrowDown');
                }
            });

            it('names each group by its own heading, though two sections share a key', async () => {
                await mountWindow({ sections: awkward });
                const names = qa('[role="group"]').map(
                    (group) =>
                        document.getElementById(group.getAttribute('aria-labelledby') ?? '')
                            ?.textContent,
                );

                expect(names.map((name) => name?.trim())).toEqual(['People', 'Orders']);
            });

            it('scrolls the row it lands on, not the first row with the same id', async () => {
                const scroll = vi.fn();
                Element.prototype.scrollIntoView = scroll;
                try {
                    await mountWindow({ sections: awkward });
                    await press('ArrowDown');
                    await press('ArrowDown');
                    expect((scroll.mock.contexts.at(-1) as HTMLElement).textContent).toContain(
                        'Seven the order',
                    );
                } finally {
                    // @ts-expect-error jsdom has none: this puts the environment back as found
                    delete Element.prototype.scrollIntoView;
                }
            });
        });

        // Reddened by comparing `current === row` again: one object placed in two sections then
        // marks both of its rows selected.
        it('marks one row selected when the same row object sits in two sections', async () => {
            const shared = { id: 'dup', label: 'Shared row', opens: '/shared' };
            await mountWindow({
                sections: [
                    { key: 'a', heading: 'A', rows: [shared] },
                    { key: 'b', heading: 'B', rows: [shared] },
                ],
            });

            expect(
                rows().filter((row) => row.getAttribute('aria-selected') === 'true'),
            ).toHaveLength(1);
            await press('ArrowDown');
            expect(selectedRow()).toBe(rowAt(1));
        });

        it('walks the arrow keys past rows that open the same thing', async () => {
            await mountWindow({
                sections: [
                    {
                        key: 'recent',
                        heading: 'Recent',
                        rows: [{ id: 'a', label: 'Ines (recent)', opens: '/customers/7' }],
                    },
                    {
                        key: 'customers',
                        heading: 'Customers',
                        rows: [
                            { id: 'b', label: 'Ines (customer)', opens: '/customers/7' },
                            { id: 'c', label: 'Beyond', opens: '/beyond' },
                        ],
                    },
                ],
            });

            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Ines (customer)');
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Beyond');
            await press('ArrowUp');
            expect(selectedRow()?.textContent).toContain('Ines (customer)');
            await press('ArrowUp');
            expect(selectedRow()?.textContent).toContain('Ines (recent)');
        });

        it('scrolls the row the arrow keys land on into view', async () => {
            const scroll = vi.fn();
            Element.prototype.scrollIntoView = scroll;
            try {
                await mountWindow();
                await press('ArrowDown');

                expect(scroll).toHaveBeenCalledTimes(1);
                expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
                expect((scroll.mock.contexts[0] as HTMLElement).id).toBe(selectedRow()?.id);
            } finally {
                // @ts-expect-error jsdom does not implement it; restore that state.
                delete Element.prototype.scrollIntoView;
            }
        });

        it('moves without error where the DOM cannot scroll', async () => {
            await mountWindow();
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Wheel delivered');
        });

        it('does not open a row on the Enter that commits a composition', async () => {
            const wrapper = await mountWindow();
            field().dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Enter',
                    isComposing: true,
                    bubbles: true,
                    cancelable: true,
                }),
            );
            await flushPromises();

            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('quiets the secondary line with a role, and takes the wash’s ink when selected', async () => {
            await mountWindow();
            const secondary = (index: number) =>
                rowAt(index).querySelector<HTMLElement>('[data-slot="result-secondary"]')!;

            expect(secondary(0).classList.contains('text-accent-foreground')).toBe(true);
            expect(secondary(1).classList.contains('text-muted-foreground')).toBe(true);
            expect(
                qa('[data-slot="result-secondary"]').some((el) => /opacity/.test(el.className)),
            ).toBe(false);
        });

        it('falls back to the first row of the first section that has rows', async () => {
            const wrapper = await mountWindow();
            await press('ArrowDown');

            await wrapper.setProps({
                sections: [
                    { key: 'empty', heading: 'Empty first', rows: [] },
                    {
                        key: 'other',
                        heading: 'Other',
                        rows: [
                            { id: 'o1', label: 'First of other', opens: '/o1' },
                            { id: 'o2', label: 'Second of other', opens: '/o2' },
                        ],
                    },
                ],
            });
            await flushPromises();

            expect(selectedRow()?.textContent).toContain('First of other');
            expect(selectedRow()?.getAttribute('data-slot')).toBe('result-row');
            expect(
                rows().filter((row) => row.getAttribute('aria-selected') === 'true'),
            ).toHaveLength(1);
        });

        it('emits the opens of the selected row on Enter', async () => {
            const wrapper = await mountWindow();
            await press('ArrowDown');
            await press('Enter');

            expect(wrapper.emitted('select')).toEqual([['/orders/2042']]);
        });

        it('emits the opens of a row that is clicked', async () => {
            const wrapper = await mountWindow();
            rowAt(2).click();
            await flushPromises();

            expect(wrapper.emitted('select')).toEqual([['/settings']]);
        });

        // Reddened by dropping `emit('update:open', false)` from `choose()`.
        it('asks to close with the selection, on Enter and on a click alike', async () => {
            const wrapper = await mountWindow();
            await press('Enter');
            expect(wrapper.emitted('select')).toEqual([['/orders/2041']]);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);

            rowAt(2).click();
            await flushPromises();
            expect(wrapper.emitted('select')).toEqual([['/orders/2041'], ['/settings']]);
            expect(wrapper.emitted('update:open')).toEqual([[false], [false]]);
        });

        it('asks to close once the held Enter is released, with the selection', async () => {
            const wrapper = await mountWindow({ pending: true });
            await press('Enter');
            expect(wrapper.emitted('update:open')).toBeUndefined();

            await wrapper.setProps({ pending: false });
            await flushPromises();
            expect(wrapper.emitted('select')).toEqual([['/orders/2041']]);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
        });

        it('asks to close nothing when Enter finds no row', async () => {
            const wrapper = await mountWindow({ sections: [] });
            await press('Enter');

            expect(wrapper.emitted('update:open')).toBeUndefined();
        });

        it('emits nothing on Enter when there are no rows', async () => {
            const wrapper = await mountWindow({ sections: [] });
            await press('Enter');

            expect(wrapper.emitted('select')).toBeUndefined();
        });
    });

    describe('pending', () => {
        it('holds Enter while pending, and emits the selection once pending clears', async () => {
            const wrapper = await mountWindow({ pending: true });

            await press('Enter');
            expect(wrapper.emitted('select')).toBeUndefined();

            // The new answer arrives with a different row first: that is what is opened.
            await wrapper.setProps({
                pending: false,
                sections: [
                    {
                        key: 'new',
                        heading: 'New',
                        rows: [{ id: 'n1', label: 'Fresh answer', opens: '/fresh' }],
                    },
                ],
            });
            await flushPromises();

            expect(wrapper.emitted('select')).toEqual([['/fresh']]);
        });

        it('does not emit on its own when pending clears without an Enter', async () => {
            const wrapper = await mountWindow({ pending: true });
            await wrapper.setProps({ pending: false });
            await flushPromises();

            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('opens the held selection once, not on every later change', async () => {
            const wrapper = await mountWindow({ pending: true });
            await press('Enter');
            await wrapper.setProps({ pending: false });
            await flushPromises();
            await wrapper.setProps({ pending: true });
            await wrapper.setProps({ pending: false });
            await flushPromises();

            expect(wrapper.emitted('select')).toHaveLength(1);
        });

        // Reddened by deleting `enterHeld.value = false` from the watcher on `open`: the held Enter
        // then survives the close and opens a record the person never chose on the next answer.
        it('forgets a held Enter when the window closes, and opens nothing on the next answer', async () => {
            const wrapper = await mountWindow({ pending: true });
            await press('Enter');
            await wrapper.setProps({ open: false });
            await flushPromises();
            await wrapper.setProps({ open: true, pending: false });
            await flushPromises();

            expect(wrapper.emitted('select')).toBeUndefined();
            expect(wrapper.emitted('update:open')).toBeUndefined();
        });

        it('does not open a row from an answer that failed', async () => {
            const wrapper = await mountWindow({ pending: true });
            await press('Enter');
            await wrapper.setProps({ pending: false, failed: true });
            await flushPromises();

            expect(wrapper.emitted('select')).toBeUndefined();
        });
    });

    describe('highlighting', () => {
        const marks = (row: HTMLElement) =>
            [...row.querySelectorAll('mark')].map((mark) => mark.textContent);

        it('highlights the match in the label, case-insensitively', async () => {
            await mountWindow({ query: 'frame' });
            expect(marks(rowAt(0))).toEqual(['Frame']);
            expect(marks(rowAt(1))).toEqual([]);
        });

        it('takes the longest term first', async () => {
            await mountWindow({
                query: 'wh whee',
                sections: [
                    {
                        key: 's',
                        heading: 'S',
                        rows: [{ id: 'a', label: 'Wheelbase', opens: '/a' }],
                    },
                ],
            });
            // Shortest first would mark `Wh` and leave `eelbase` plain.
            expect(marks(rowAt(0))).toEqual(['Whee']);
        });

        it('highlights a row that matches only on its secondary line, there', async () => {
            await mountWindow({ query: '2042' });
            const row = rowAt(1);

            expect(marks(row)).toEqual(['2042']);
            expect(row.querySelector('[data-slot="result-secondary"] mark')?.textContent).toBe(
                '2042',
            );
            expect(row.querySelector('[data-slot="result-label"] mark')).toBeNull();
        });

        it('highlights both lines when both match', async () => {
            await mountWindow({ query: 'order frame' });
            expect(marks(rowAt(0))).toEqual(['Frame', 'Order']);
        });

        it('draws a query that contains markup as the characters typed', async () => {
            await mountWindow({
                query: '<b>',
                sections: [
                    {
                        key: 's',
                        heading: 'S',
                        rows: [{ id: 'a', label: 'a <b>bold</b> row', opens: '/a' }],
                    },
                ],
            });

            expect(rowAt(0).querySelector('b')).toBeNull();
            expect(marks(rowAt(0))).toEqual(['<b>']);
            expect(rowAt(0).textContent).toContain('a <b>bold</b> row');
        });

        it('takes characters that mean something in a pattern literally', async () => {
            await mountWindow({
                query: '(a+',
                sections: [
                    { key: 's', heading: 'S', rows: [{ id: 'a', label: 'x (a+ y', opens: '/a' }] },
                ],
            });
            expect(marks(rowAt(0))).toEqual(['(a+']);
        });

        it('draws no mark for an empty or blank query', async () => {
            await mountWindow({ query: '   ' });
            expect(qa('mark')).toHaveLength(0);
        });

        it('splits text into segments without building markup', () => {
            expect(splitMatches('abcd', 'ab abc')).toEqual([
                { text: 'abc', match: true },
                { text: 'd', match: false },
            ]);
            expect(splitMatches('a<i>b', '<i>')).toEqual([
                { text: 'a', match: false },
                { text: '<i>', match: true },
                { text: 'b', match: false },
            ]);
            expect(splitMatches('plain', '')).toEqual([{ text: 'plain', match: false }]);
        });
    });

    describe('empty and failed', () => {
        it('draws the empty state when there are no rows', async () => {
            await mountWindow({ sections: [{ key: 'e', heading: 'E', rows: [] }] });

            expect(q('[data-testid="result-empty"]')?.textContent).toContain('No results');
            expect(q('[role="listbox"]')).toBeNull();
        });

        it('draws no empty state while rows are showing', async () => {
            await mountWindow();
            expect(q('[data-testid="result-empty"]')).toBeNull();
        });

        it('draws the failure state, and not the rows or the empty state', async () => {
            await mountWindow({ failed: true });

            expect(q('[data-testid="result-failed"]')?.textContent).toContain(
                'The results could not be loaded',
            );
            expect(q('[data-testid="result-empty"]')).toBeNull();
            expect(rows()).toHaveLength(0);
        });
    });

    describe('the field', () => {
        it('derives its expanded state from the rows it has', async () => {
            const wrapper = await mountWindow();
            expect(field().getAttribute('aria-expanded')).toBe('true');
            expect(field().getAttribute('aria-controls')).toBe(q('[role="listbox"]')?.id);

            await wrapper.setProps({ sections: [] });
            await flushPromises();
            expect(field().getAttribute('aria-expanded')).toBe('false');
        });

        it('is a combobox over a listbox, with options in groups', async () => {
            await mountWindow();
            expect(field().getAttribute('role')).toBe('combobox');
            expect(q('[role="listbox"]')).not.toBeNull();
            expect(qa('[role="option"]')).toHaveLength(3);
            expect(qa('[role="group"]')).toHaveLength(2);
        });

        it('reports what is typed as the query', async () => {
            const wrapper = await mountWindow();
            field().value = 'whe';
            field().dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();

            expect(wrapper.emitted('update:query')).toEqual([['whe']]);
        });

        it('shows the query it is given', async () => {
            await mountWindow({ query: 'frame' });
            expect(field().value).toBe('frame');
        });

        it('asks to close on Escape', async () => {
            const wrapper = await mountWindow();
            document.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
        });
    });

    describe('the live region', () => {
        it('announces the result count, and the count again when the answer changes', async () => {
            const wrapper = await mountWindow();
            expect(status()?.getAttribute('role')).toBe('status');
            expect(status()?.getAttribute('aria-live')).toBe('polite');
            const region = status();
            expect(region?.textContent).toContain('Results: 3');

            await wrapper.setProps({ sections: [sections[1]!] });
            await flushPromises();

            // The same element, with new text: a region replaced is not announced.
            expect(status()).toBe(region);
            expect(region?.textContent).toContain('Results: 1');
            expect(region?.textContent).not.toContain('Results: 3');
        });

        it('announces a change of scope, once, and not an unchanged one', async () => {
            const wrapper = await mountWindow();
            expect(status()?.textContent).not.toContain('Showing');

            await wrapper.setProps({ sections: [sections[1]!] });
            await flushPromises();
            expect(status()?.textContent).toContain('Showing: Pages');

            // Same headings, different rows: the scope did not change.
            await wrapper.setProps({
                sections: [
                    {
                        key: 'pages',
                        heading: 'Pages',
                        rows: [
                            { id: 'p1', label: 'Settings', opens: '/settings' },
                            { id: 'p2', label: 'Profile', opens: '/profile' },
                        ],
                    },
                ],
            });
            await flushPromises();
            expect(status()?.textContent).toContain('Results: 2');
            expect(status()?.textContent).not.toContain('Showing');
        });

        it('announces the failure', async () => {
            const wrapper = await mountWindow();
            await wrapper.setProps({ failed: true });
            await flushPromises();

            expect(status()?.textContent).toContain('The results could not be loaded');
        });

        it('announces the empty answer', async () => {
            const wrapper = await mountWindow();
            await wrapper.setProps({ sections: [] });
            await flushPromises();

            expect(status()?.textContent).toContain('No results');
        });

        it('says nothing new while an answer is pending', async () => {
            const wrapper = await mountWindow();
            const before = status()?.textContent;
            await wrapper.setProps({ pending: true, sections: [] });
            await flushPromises();

            expect(status()?.textContent).toBe(before);
        });
    });

    describe('copy and naming', () => {
        it('names the dialog from the registry and draws the hints and placeholder', async () => {
            await mountWindow();
            const dialog = q('[role="dialog"]')!;
            const title = document.getElementById(dialog.getAttribute('aria-labelledby')!);

            expect(title?.textContent).toBe('Search and jump to');
            expect(field().getAttribute('placeholder')).toBe('Type to search');
            expect(field().getAttribute('aria-label')).toBe('Search');
            const hints = q('[data-testid="result-hints"]')?.textContent ?? '';
            expect(hints).toContain('Move');
            expect(hints).toContain('Open');
            expect(hints).toContain('Close');
            expect(qa('[data-testid="result-hints"] kbd').map((el) => el.textContent)).toEqual([
                '↑',
                '↓',
                '↵',
                'Esc',
            ]);
        });

        // Reddened by naming the listbox `resultWindowName` again: the dialog's name is then
        // announced a second time on arriving in the list.
        it('does not give the dialog and the listbox the same accessible name', async () => {
            await mountWindow();
            const dialog = q('[role="dialog"]')!;
            const title = document.getElementById(dialog.getAttribute('aria-labelledby')!);

            expect(q('[role="listbox"]')?.getAttribute('aria-label')).toBeTruthy();
            expect(q('[role="listbox"]')?.getAttribute('aria-label')).not.toBe(title?.textContent);
        });

        it('takes every piece of fixed copy from the registry, none of it English in German', async () => {
            const wrapper = mount(
                defineComponent({
                    setup() {
                        provideUiLabels({
                            resultWindowName: 'Suchen und springen zu',
                            resultWindowField: 'Suche',
                            resultWindowPlaceholder: 'Suchbegriff eingeben',
                            resultWindowEmpty: 'Keine Ergebnisse',
                            resultWindowFailed: 'Fehlgeschlagen',
                            resultWindowCount: 'Ergebnisse: {count}',
                            resultWindowScope: 'Angezeigt: {scope}',
                            resultWindowHintMove: 'Bewegen',
                            resultWindowHintOpen: 'Öffnen',
                            resultWindowHintClose: 'Schließen',
                        });
                        return () => h(ResultWindow, { open: true, sections, query: '' });
                    },
                }),
                { attachTo: document.body },
            );
            mounted.push(wrapper as unknown as VueWrapper);
            await flushPromises();

            const dialog = q('[role="dialog"]')!;
            expect(
                document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent,
            ).toBe('Suchen und springen zu');
            expect(field().getAttribute('placeholder')).toBe('Suchbegriff eingeben');
            expect(status()?.textContent).toContain('Ergebnisse: 3');
            const hints = q('[data-testid="result-hints"]')?.textContent ?? '';
            expect(hints).toContain('Bewegen');
            expect(hints).not.toMatch(/Move|Open|Close/);
            expect(dialog.textContent).not.toMatch(/Search|Type to|Results:/);
        });

        it('draws no heading of its own and logs no missing-description warning', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            await mountWindow();

            const dialog = q('[role="dialog"]')!;
            expect(dialog.hasAttribute('aria-describedby')).toBe(false);
            expect(
                warn.mock.calls.some((args) => String(args[0]).includes('Missing `Description`')),
            ).toBe(false);
            expect(warn).not.toHaveBeenCalled();
        });

        it('draws nothing while closed', async () => {
            await mountWindow({ open: false });
            expect(q('[role="dialog"]')).toBeNull();
        });
    });

    describe('the magnifier slot', () => {
        it('draws a glyph by default', async () => {
            await mountWindow();
            expect(q('[data-testid="result-magnifier"] svg')).not.toBeNull();
        });

        it('replaces the drawn glyph with a caller’s slot content', async () => {
            await mountWindow(
                {},
                { magnifier: () => h('span', { 'data-testid': 'mine' }, 'find') },
            );
            expect(q('[data-testid="mine"]')).not.toBeNull();
            expect(q('[data-testid="result-magnifier"] svg')).toBeNull();
        });

        it('is not reachable through the barrel under an icon name', () => {
            expect(Object.keys(barrel).filter((name) => name.endsWith('Icon'))).toEqual([]);
            expect(barrel.ResultWindow).toBe(ResultWindow);
        });
    });
});
