import { provideUiLabels } from '../../labels';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { Dialog } from '../dialog';
import * as barrel from '../../index';
import ResultWindow from './ResultWindow.vue';
import ResultWindowTrigger from './ResultWindowTrigger.vue';
import type { ResultSection } from './results';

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

/** The rows a `select` carries as its second argument. */
const frame = sections[0]!.rows[0]!;
const wheel = sections[0]!.rows[1]!;
const settings = sections[1]!.rows[0]!;
const fresh = { id: 'n1', label: 'Fresh answer', opens: '/fresh' };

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

        it('moves with the arrow keys, and clamps at both ends', async () => {
            await mountWindow();

            await press('ArrowUp');
            expect(selectedRow()?.textContent).toContain('Frame ready');
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Wheel delivered');
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Settings');
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Settings');
            await press('ArrowUp');
            expect(selectedRow()?.textContent).toContain('Wheel delivered');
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
                for (const expected of ['Seven the person', 'Spaced', 'Seven the order']) {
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

            expect(wrapper.emitted('select')).toEqual([['/orders/2042', wheel]]);
        });

        it('emits the opens of a row that is clicked', async () => {
            const wrapper = await mountWindow();
            rowAt(2).click();
            await flushPromises();

            expect(wrapper.emitted('select')).toEqual([['/settings', settings]]);
        });

        it('passes the chosen row as the second argument of select', async () => {
            // Two rows open the same thing: the row tells them apart, and it is the caller's object.
            const twin = { id: 'r3', label: 'Frame (copy)', opens: '/orders/2041' };
            const wrapper = await mountWindow({
                sections: [{ key: 'records', heading: 'Records', rows: [frame, twin] }],
            });
            await press('ArrowDown');
            await press('Enter');
            const [opens, row] = wrapper.emitted('select')![0]!;
            expect(opens).toBe('/orders/2041');
            expect(row).toBe(twin);

            rowAt(0).click();
            await flushPromises();
            expect(wrapper.emitted('select')![1]![1]).toBe(frame);
        });

        // Reddened by dropping `emit('update:open', false)` from `choose()`.
        it('asks to close with the selection, on Enter and on a click alike', async () => {
            const wrapper = await mountWindow();
            await press('Enter');
            expect(wrapper.emitted('select')).toEqual([['/orders/2041', frame]]);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);

            rowAt(2).click();
            await flushPromises();
            expect(wrapper.emitted('select')).toEqual([
                ['/orders/2041', frame],
                ['/settings', settings],
            ]);
            expect(wrapper.emitted('update:open')).toEqual([[false], [false]]);
        });

        it('asks to close once the held Enter is released, with the selection', async () => {
            const wrapper = await mountWindow({ pending: true });
            await press('Enter');
            expect(wrapper.emitted('update:open')).toBeUndefined();

            await wrapper.setProps({ pending: false });
            await flushPromises();
            expect(wrapper.emitted('select')).toEqual([['/orders/2041', frame]]);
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
                        rows: [fresh],
                    },
                ],
            });
            await flushPromises();

            expect(wrapper.emitted('select')).toEqual([['/fresh', fresh]]);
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

    describe('search', () => {
        afterEach(() => vi.useRealTimers());

        /**
         * Mounts on real timers (the dialog settles on them), then takes the clock over. The query
         * is bound as `v-model:query` binds it: the field's model emits only a change from its prop.
         */
        async function mountSearching(props: Record<string, unknown> = {}) {
            vi.useRealTimers();
            const wrapper: Awaited<ReturnType<typeof mountWindow>> = await mountWindow({
                'onUpdate:query': (query: string) => wrapper.setProps({ query }),
                // A caller that searches binds `search`; one that does not is a case of its own.
                onSearch: () => {},
                ...props,
            });
            vi.useFakeTimers();
            return wrapper;
        }

        async function type(text: string) {
            field().value = text;
            field().dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
        }

        it('emits search once, debounce ms after the last typed change', async () => {
            const wrapper = await mountSearching();
            await type('wh');
            vi.advanceTimersByTime(100);
            await type('whe');
            vi.advanceTimersByTime(249);
            expect(wrapper.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(1);
            expect(wrapper.emitted('search')).toEqual([['whe']]);
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toEqual([['whe']]);

            wrapper.unmount();
            const quick = await mountSearching({ debounce: 100 });
            await type('whe');
            vi.advanceTimersByTime(99);
            expect(quick.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(1);
            expect(quick.emitted('search')).toEqual([['whe']]);
        });

        it('emits search with the trimmed query', async () => {
            const wrapper = await mountSearching();
            await type('  whe ');
            vi.advanceTimersByTime(250);
            expect(wrapper.emitted('search')).toEqual([['whe']]);
        });

        it('emits no search under minQuery', async () => {
            const wrapper = await mountSearching({ minQuery: 3 });
            await type('wh');
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toBeUndefined();

            wrapper.unmount();
            const plain = await mountSearching();
            await type('w');
            vi.advanceTimersByTime(250);
            expect(plain.emitted('search')).toEqual([['w']]);
        });

        it('emits an empty search at once when the query is cleared', async () => {
            const wrapper = await mountSearching();
            await type('whe');
            await type('');
            expect(wrapper.emitted('search')).toEqual([['']]);
            vi.advanceTimersByTime(1000);
            // The waiting `whe` was dropped, and a space on an empty field is no second emptying.
            await type(' ');
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toEqual([['']]);
        });

        it('emits nothing on open', async () => {
            const wrapper = await mountSearching({ open: false, query: 'frame' });
            await wrapper.setProps({ open: true });
            await flushPromises();
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toBeUndefined();
        });

        it('drops a waiting search on close, on unmount and on a query set from outside', async () => {
            const closing = await mountSearching();
            await type('whe');
            await closing.setProps({ open: false });
            vi.advanceTimersByTime(1000);
            expect(closing.emitted('search')).toBeUndefined();
            closing.unmount();

            const leaving = await mountSearching();
            await type('whe');
            leaving.unmount();
            // An unmounted component's emit is swallowed, so the clock is what is checked: once
            // the unmount's own short timers have run, the 250ms search timer must be gone too.
            vi.advanceTimersByTime(200);
            expect(vi.getTimerCount()).toBe(0);
            vi.advanceTimersByTime(1000);
            expect(leaving.emitted('search')).toBeUndefined();

            const reset = await mountSearching();
            await type('whe');
            // The parent echoes the typed text: that is no change from outside.
            await reset.setProps({ query: 'whe' });
            await type('wheel');
            await reset.setProps({ query: '' });
            vi.advanceTimersByTime(1000);
            expect(reset.emitted('search')).toBeUndefined();
        });

        it('Enter while a search waits sends it at once and opens nothing', async () => {
            const wrapper = await mountSearching();
            await type('whe');
            await press('Enter');
            expect(wrapper.emitted('search')).toEqual([['whe']]);
            expect(wrapper.emitted('select')).toBeUndefined();
            expect(wrapper.emitted('update:open')).toBeUndefined();
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toEqual([['whe']]);

            // With nothing waiting, Enter opens the selected row as before.
            await press('Enter');
            expect(wrapper.emitted('select')).toHaveLength(1);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
        });

        const answered = [{ key: 'new', heading: 'New', rows: [fresh] }];

        // Fails if: Enter in the debounce and Enter in flight go by two rules again.
        it('holds the Enter that sent a waiting search, and opens its answer', async () => {
            const wrapper: Awaited<ReturnType<typeof mountWindow>> = await mountSearching({
                onSearch: () => void wrapper.setProps({ pending: true }),
            });
            await type('whe');
            await press('Enter');
            expect(wrapper.emitted('select')).toBeUndefined();
            await wrapper.setProps({ pending: false, sections: answered });
            expect(wrapper.emitted('select')).toEqual([['/fresh', fresh]]);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
        });

        it('holds it for a caller that sets no pending, until other rows arrive', async () => {
            const wrapper = await mountSearching();
            await type('whe');
            await press('Enter');
            // The same rows in a fresh array, and a list cleared first, are no answer.
            await wrapper.setProps({ sections: structuredClone(sections) });
            await wrapper.setProps({ sections: [] });
            expect(wrapper.emitted('select')).toBeUndefined();
            await wrapper.setProps({ sections: answered });
            expect(wrapper.emitted('select')).toEqual([['/fresh', fresh]]);
        });

        it('forgets a held Enter when the person types on', async () => {
            const wrapper = await mountSearching({ pending: true });
            await press('Enter');
            await type('whe');
            await wrapper.setProps({ pending: false, sections: answered });
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('forgets it when the answer failed or found nothing', async () => {
            for (const end of [{ failed: true }, { sections: [] }]) {
                const wrapper = await mountSearching();
                await type('whe');
                await press('Enter');
                await wrapper.setProps({ pending: true });
                await wrapper.setProps({ pending: false, ...end });
                await wrapper.setProps({ failed: false, sections: answered });
                expect(wrapper.emitted('select')).toBeUndefined();
                wrapper.unmount();
            }
        });

        it('takes the repeats of a key kept down as the one Enter', async () => {
            const wrapper = await mountSearching();
            await type('whe');
            await press('Enter');
            field().dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }),
            );
            await nextTick();
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('holds no Enter with holdEnter off, in the debounce or in flight', async () => {
            const wrapper = await mountSearching({ holdEnter: false });
            await type('whe');
            await press('Enter');
            expect(wrapper.emitted('search')).toEqual([['whe']]);
            await wrapper.setProps({ pending: true });
            await press('Enter');
            await wrapper.setProps({ pending: false, sections: answered });
            expect(wrapper.emitted('select')).toBeUndefined();
        });

        it('leaves Enter alone when no search listener is bound', async () => {
            const wrapper = await mountSearching({ onSearch: undefined });
            await type('whe');
            await press('Enter');
            // Nothing waits, so Enter opens the selected row exactly as it did before `search`.
            expect(wrapper.emitted('select')).toEqual([['/orders/2041', frame]]);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toBeUndefined();
        });

        it('holds Enter while pending with no search listener, and opens when the rows arrive', async () => {
            vi.useRealTimers();
            const wrapper: Awaited<ReturnType<typeof mountWindow>> = await mountWindow({
                // The caller starts its own request from the query and says so with `pending`.
                'onUpdate:query': (query: string) => wrapper.setProps({ query, pending: true }),
            });
            vi.useFakeTimers();
            await type('fre');
            await flushPromises();
            await press('Enter');
            expect(wrapper.emitted('select')).toBeUndefined();

            await wrapper.setProps({
                pending: false,
                sections: [{ key: 'new', heading: 'New', rows: [fresh] }],
            });
            await flushPromises();
            expect(wrapper.emitted('select')).toEqual([['/fresh', fresh]]);
            expect(wrapper.emitted('search')).toBeUndefined();
        });

        it('sends the empty search after the caller sets the query back to the typed value', async () => {
            const wrapper = await mountSearching();
            await type('whe');
            vi.advanceTimersByTime(250);
            // From outside: emptied, then given back exactly what was typed.
            await wrapper.setProps({ query: '' });
            await wrapper.setProps({ query: 'whe' });
            await type('');
            expect(wrapper.emitted('search')).toEqual([['whe'], ['']]);
        });

        it('keeps a waiting search when the caller echoes an older typed value late', async () => {
            // A caller that echoes nothing at once: its echo is set by hand, after the next key.
            const wrapper = await mountSearching({ 'onUpdate:query': () => {} });
            await type('a');
            await type('ab');
            await wrapper.setProps({ query: 'a' });
            vi.advanceTimersByTime(250);
            expect(wrapper.emitted('search')).toEqual([['ab']]);
        });

        it('sends nothing again for an edit that changes only white space', async () => {
            const wrapper = await mountSearching();
            await type('ab');
            vi.advanceTimersByTime(250);
            await type('ab ');
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toEqual([['ab']]);
            // Nothing waits, so Enter opens the selected row.
            await press('Enter');
            expect(wrapper.emitted('select')).toHaveLength(1);
        });

        it('opens nothing and sends nothing on Enter under minQuery', async () => {
            const wrapper = await mountSearching({ minQuery: 3 });
            await type('wh');
            await press('Enter');
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toBeUndefined();
            expect(wrapper.emitted('select')).toBeUndefined();
            expect(wrapper.emitted('update:open')).toBeUndefined();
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

        // Fails if: the marks go back to comparing letter by letter, accents and all.
        it('marks a name typed without its accents, at the start of a word', async () => {
            await mountWindow({
                query: 'mull',
                sections: [
                    {
                        key: 's',
                        heading: 'S',
                        rows: [{ id: 'a', label: 'Amull Müller', opens: '/a' }],
                    },
                ],
            });
            expect(marks(rowAt(0))).toEqual(['Müll']);
            expect(rowAt(0).textContent).toContain('Amull Müller');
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

// Stage 3c: the window as the command palette (a minimum query, a loading row, leading visuals,
// a trailing word, a retry, the chosen row's inset ring, the trigger).
describe('ResultWindow as the command palette', () => {
    const WrenchGlyph = defineComponent({
        setup: () => () => h('svg', { 'data-testid': 'wrench-glyph' }),
    });
    const palette: ResultSection[] = [
        {
            key: 'customers',
            heading: 'Customers',
            icon: WrenchGlyph,
            rows: [
                {
                    id: 'c1',
                    label: 'Linden, Mara',
                    secondary: 'mara@example.org',
                    trailing: 'Customer',
                    leading: { kind: 'avatar', initials: 'ML' },
                    opens: '/customers/1',
                },
            ],
        },
        {
            key: 'jobs',
            heading: 'Jobs',
            rows: [
                {
                    id: 'j1',
                    label: '#1042 Brake service',
                    leading: { kind: 'icon', icon: WrenchGlyph },
                    opens: '/jobs/1042',
                },
            ],
        },
    ];
    const HINT = 'Minimum characters to search: 2.';
    const minHint = () => q('[data-testid="result-min-query"]');

    // Fails if: the shipped rows move without the new props.
    it("keeps today's window without minQuery", async () => {
        await mountWindow({ query: 'l' });
        expect(rows()).toHaveLength(3);
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-loading"]')).toBeNull();
        expect([...rowAt(1).classList].sort()).toEqual(
            [
                'cursor-pointer',
                'flex',
                'flex-col',
                'min-w-0',
                'px-3',
                'py-1.5',
                'rounded-md',
                'text-popover-foreground',
                'text-sm',
            ].sort(),
        );
        expect(rowAt(1).children).toHaveLength(2);
        expect(q('[data-slot="result-heading"]')!.className).toBe(
            'text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold',
        );
    });

    it('shows the hint under the minimum, as the status, and opens nothing', async () => {
        const wrapper = await mountWindow({ query: 'l', minQuery: 2 });
        expect(minHint()?.textContent?.trim()).toBe(HINT);
        expect(qa('[role="option"]')).toHaveLength(0);
        expect(status()?.textContent?.trim()).toBe(HINT);
        expect(field().getAttribute('aria-expanded')).toBe('false');
        await press('Enter');
        expect(wrapper.emitted('select')).toBeUndefined();
    });

    it('draws the sections for an empty query and at the minimum', async () => {
        const wrapper = await mountWindow({ query: '', minQuery: 2 });
        expect(rows()).toHaveLength(3);
        expect(minHint()).toBeNull();
        await wrapper.setProps({ query: 'fr' });
        await flushPromises();
        expect(rows()).toHaveLength(3);
        expect(minHint()).toBeNull();
    });

    // Fails if: an empty field over no rows claims that a search found nothing.
    it('shows the hint, not "No results", for an empty query with no rows', async () => {
        const wrapper = await mountWindow({ query: ' ', minQuery: 2, sections: [] });
        expect(minHint()?.textContent?.trim()).toBe(HINT);
        expect(q('[data-testid="result-empty"]')).toBeNull();
        expect(status()?.textContent?.trim()).toBe(HINT);

        await wrapper.setProps({ query: 'zz' });
        await flushPromises();
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-empty"]')).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe('No results');

        await wrapper.setProps({ query: '' });
        await flushPromises();
        expect(minHint()).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe(HINT);
    });

    it('keeps the loading row, the failure and "No results" over an empty query', async () => {
        const wrapper = await mountWindow({
            query: '',
            minQuery: 2,
            sections: [],
            pending: true,
        });
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-loading"]')).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe('');
        await wrapper.setProps({ pending: false, failed: true });
        await flushPromises();
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-failed"]')).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe('The results could not be loaded');
        await wrapper.setProps({ failed: false, minQuery: undefined });
        await flushPromises();
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-empty"]')).not.toBeNull();
    });

    it('ignores a minimum that is not a positive integer', async () => {
        const wrapper = await mountWindow({ query: 'l', minQuery: 0 });
        expect(rows()).toHaveLength(3);
        await wrapper.setProps({ minQuery: 1.5 });
        await flushPromises();
        expect(rows()).toHaveLength(3);
        expect(minHint()).toBeNull();
    });

    it('draws the loading row while pending and keeps the rows', async () => {
        const wrapper = await mountWindow({ query: 'fr', pending: true });
        const loading = q('[data-testid="result-loading"]')!;
        expect(loading.getAttribute('aria-hidden')).toBe('true');
        expect(loading.textContent?.trim()).toBe('Searching…');
        const spinner = loading.querySelector('[data-slot="spinner"]')!;
        expect(spinner.classList.contains('size-3.5')).toBe(true);
        expect(spinner.classList.contains('text-primary')).toBe(true);
        expect(rows()).toHaveLength(3);
        expect(status()?.textContent).not.toContain('Searching');
        await wrapper.setProps({ pending: false });
        await flushPromises();
        expect(q('[data-testid="result-loading"]')).toBeNull();
    });

    it('draws a leading tile and an avatar, hidden from assistive technology', async () => {
        await mountWindow({ sections: palette });
        const avatar = rowAt(0).querySelector('[data-slot="record-avatar"]')!;
        expect(avatar.getAttribute('aria-hidden')).toBe('true');
        expect(avatar.classList.contains('size-7')).toBe(true);
        expect(avatar.textContent).toBe('ML');
        const tile = rowAt(1).querySelector('[data-slot="result-leading"]')!;
        expect(tile.getAttribute('aria-hidden')).toBe('true');
        expect(tile.className).toBe(
            'bg-muted text-muted-foreground grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-[15px]',
        );
        expect(tile.querySelector('[data-testid="wrench-glyph"]')).not.toBeNull();
        expect(rowAt(1).classList.contains('items-center')).toBe(true);
        expect(rowAt(1).classList.contains('flex-col')).toBe(false);
    });

    it('draws a section glyph before the heading, hidden', async () => {
        await mountWindow({ sections: palette });
        const [first, second] = qa('[data-slot="result-heading"]');
        const glyph = first!.querySelector('[data-testid="wrench-glyph"]')!;
        expect(glyph.closest('[aria-hidden="true"]')).not.toBeNull();
        expect(first!.classList.contains('items-center')).toBe(true);
        expect(first!.textContent?.trim()).toBe('Customers');
        expect(second!.className).toBe(
            'text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold',
        );
    });

    it('reads the trailing word as part of the option, after the secondary line', async () => {
        await mountWindow({ sections: palette, query: 'lind' });
        // What assistive technology reads: the row without its hidden parts.
        const read = rowAt(0).cloneNode(true) as HTMLElement;
        read.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
        expect(read.textContent?.trim()).toBe('Linden, Maramara@example.orgCustomer');
        const trailing = rowAt(0).querySelector('[data-slot="result-trailing"]')!;
        expect(trailing.closest('[aria-hidden="true"]')).toBeNull();
        expect(trailing.querySelector('mark')).toBeNull();
        expect(trailing.classList.contains('text-accent-foreground')).toBe(true);
        await press('ArrowDown');
        expect(trailing.classList.contains('text-muted-foreground')).toBe(true);
    });

    it('rings the chosen row inset, and no other', async () => {
        await mountWindow();
        expect(rowAt(0).classList.contains('ring-inset')).toBe(true);
        expect(rowAt(0).classList.contains('ring-2')).toBe(true);
        expect(rowAt(0).classList.contains('ring-ring')).toBe(true);
        expect(rowAt(1).classList.contains('ring-2')).toBe(false);
    });

    it('offers a retry only with a listener, and keeps the focus in the field', async () => {
        await mountWindow({ failed: true });
        expect(q('[data-slot="result-retry"]')).toBeNull();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        const onRetry = vi.fn();
        await mountWindow({ failed: true, onRetry });
        const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
        expect(retry.getAttribute('type')).toBe('button');
        expect(retry.textContent?.trim()).toBe('Try again');
        expect(q('[data-testid="result-failed"]')!.contains(retry)).toBe(true);
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        retry.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
        retry.click();
        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    // A key as a browser delivers it: the keydown first, and the browser's own default action
    // (Tab moves the focus on, Enter on a button presses it) only when nothing prevented it.
    async function key(on: HTMLElement, name: 'Tab' | 'Enter' | ' ', next?: HTMLElement) {
        const down = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
        on.dispatchEvent(down);
        // A button acts on Space at the key's release, and only if neither half was cancelled.
        const up = new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true });
        if (name === ' ' && !down.defaultPrevented) on.dispatchEvent(up);
        if (!down.defaultPrevented && !up.defaultPrevented) {
            if (name === 'Tab') next?.focus();
            else on.click();
        }
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    }

    /** A caller that retries: the failure clears and a search is in flight. */
    const Retrying = (withDialog: boolean) =>
        defineComponent({
            components: { JobDialog: Dialog, Palette: ResultWindow },
            setup: () => {
                const failed = ref(true);
                const pending = ref(false);
                const retry = () => {
                    failed.value = false;
                    pending.value = true;
                };
                return {
                    job: ref(true),
                    search: ref(true),
                    sections,
                    failed,
                    pending,
                    retry,
                    withDialog,
                };
            },
            template: `
                <JobDialog v-if="withDialog" v-model:open="job" title="Job #1042"><p>On the bench.</p></JobDialog>
                <Palette v-model:open="search" :sections="sections" query="brake" :failed="failed"
                    :pending="pending" @retry="retry" />`,
        });

    for (const withDialog of [false, true]) {
        const where = withDialog ? ' over a Dialog' : '';
        it(`reaches the retry by Tab and keeps the focus in the field after Enter${where}`, async () => {
            const wrapper = mount(Retrying(withDialog), { attachTo: document.body });
            mounted.push(wrapper as unknown as VueWrapper);
            await flushPromises();
            await new Promise((resolve) => setTimeout(resolve, 20));
            field().focus();
            const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
            await key(field(), 'Tab', retry);
            expect(document.activeElement).toBe(retry);
            await key(retry, 'Enter');
            expect(q('[data-slot="result-retry"]')).toBeNull();
            expect(document.activeElement).toBe(field());
        });

        it(`retries on Space and keeps the focus in the field${where}`, async () => {
            const wrapper = mount(Retrying(withDialog), { attachTo: document.body });
            mounted.push(wrapper as unknown as VueWrapper);
            await flushPromises();
            await new Promise((resolve) => setTimeout(resolve, 20));
            field().focus();
            const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
            await key(field(), 'Tab', retry);
            await key(retry, ' ');
            expect(q('[data-slot="result-retry"]')).toBeNull();
            expect(document.activeElement).toBe(field());
        });

        it(`keeps the focus in the field after a pointer retry${where}`, async () => {
            const wrapper = mount(Retrying(withDialog), { attachTo: document.body });
            mounted.push(wrapper as unknown as VueWrapper);
            await flushPromises();
            await new Promise((resolve) => setTimeout(resolve, 20));
            field().focus();
            const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
            const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
            retry.dispatchEvent(down);
            expect(down.defaultPrevented).toBe(true);
            retry.click();
            await flushPromises();
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(document.activeElement).toBe(field());
        });
    }

    it('hides the failure sentence beside a retry, and exposes the button', async () => {
        await mountWindow({ failed: true, onRetry: vi.fn() });
        const line = q('[data-testid="result-failed"]')!;
        expect(line.getAttribute('aria-hidden')).toBeNull();
        const retry = q('[data-slot="result-retry"]')!;
        expect(retry.closest('[aria-hidden="true"]')).toBeNull();
        // What assistive technology reads of the line: the button alone; the status has the rest.
        const read = line.cloneNode(true) as HTMLElement;
        read.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
        expect(read.textContent?.trim()).toBe('Try again');
        expect(line.textContent).toContain(status()!.textContent!.trim());
    });

    it('draws the shipped failure line without a retry', async () => {
        await mountWindow({ failed: true });
        expect(q('[data-testid="result-failed"]')!.outerHTML).toBe(
            `<p data-testid="result-failed" aria-hidden="true" class="text-destructive px-4 py-6 text-center text-sm">${status()!.textContent!.trim()}</p>`,
        );
    });

    it('announces a second failure after a retry', async () => {
        const wrapper = await mountWindow({ failed: true, query: 'brake' });
        const failure = status()!.textContent!.trim();
        expect(failure).not.toBe('');
        await wrapper.setProps({ failed: false, pending: true });
        await flushPromises();
        expect(status()!.textContent!.trim()).toBe('');
        await wrapper.setProps({ failed: true, pending: false });
        await flushPromises();
        expect(status()!.textContent!.trim()).toBe(failure);
    });

    /** Every text the status takes, in order, from now on. */
    function said(): string[] {
        const texts: string[] = [];
        const observer = new MutationObserver(() => texts.push(status()!.textContent!.trim()));
        observer.observe(status()!, { childList: true, characterData: true, subtree: true });
        return texts;
    }

    it('announces a failure again after a retry the caller answers without pending', async () => {
        // The caller retries and fails again with `failed` held true throughout.
        await mountWindow({ failed: true, query: 'brake', onRetry: vi.fn() });
        const failure = status()!.textContent!.trim();
        const texts = said();
        q<HTMLButtonElement>('[data-slot="result-retry"]')!.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        // Cleared for longer than a task, so a screen reader sees the sentence come back.
        expect(status()!.textContent!.trim()).toBe('');
        await new Promise((resolve) => setTimeout(resolve, 150));
        await flushPromises();
        expect(texts).toEqual(['', failure]);
        expect(status()!.textContent!.trim()).toBe(failure);
    });

    it('clears the failure while a search is in flight with failed still set', async () => {
        const wrapper = await mountWindow({ failed: true, query: 'brake' });
        const failure = status()!.textContent!.trim();
        await wrapper.setProps({ failed: true, pending: true });
        await flushPromises();
        expect(status()!.textContent!.trim()).toBe('');
        await wrapper.setProps({ failed: true, pending: false });
        await flushPromises();
        expect(status()!.textContent!.trim()).toBe(failure);
    });

    it('draws only the loading row while the first search is in flight', async () => {
        await mountWindow({ sections: [], query: 'brake', pending: true });
        expect(q('[data-testid="result-loading"]')).not.toBeNull();
        expect(q('[data-testid="result-empty"]')).toBeNull();
        expect(q('[role="listbox"]')).toBeNull();
    });

    it('counts characters, not code units, against the minimum', async () => {
        await mountWindow({ minQuery: 2, query: '\u{1F6B2}' });
        expect(q('[data-testid="result-min-query"]')).not.toBeNull();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        await mountWindow({ minQuery: 2, query: '\u{1F6B2}\u{1F6B2}' });
        expect(q('[data-testid="result-min-query"]')).toBeNull();
    });

    it('leaves the dialog behind it open, and Escape then closes the dialog', async () => {
        const Host = defineComponent({
            components: { JobDialog: Dialog, Palette: ResultWindow },
            setup: () => ({ job: ref(true), search: ref(true), sections }),
            template: `
                <JobDialog v-model:open="job" title="Job #1042"><p>On the bench.</p></JobDialog>
                <Palette v-model:open="search" :sections="sections" query="" />`,
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper as unknown as VueWrapper);
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(qa('[role="dialog"]')).toHaveLength(2);

        field().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(qa('[role="dialog"]')).toHaveLength(1);
        expect(q('[role="dialog"]')!.textContent).toContain('Job #1042');

        (document.activeElement ?? document).dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(qa('[role="dialog"]')).toHaveLength(0);
    });
});

describe('ResultWindowTrigger', () => {
    it('names the trigger by its label, with the keycaps hidden', async () => {
        const onClick = vi.fn();
        const wrapper = mount(ResultWindowTrigger, {
            props: { label: 'Search', keys: ['⌘', 'K'], onClick },
            attachTo: document.body,
        });
        mounted.push(wrapper as unknown as VueWrapper);
        const button = wrapper.get('button').element;
        expect(button.getAttribute('type')).toBe('button');
        expect(button.textContent?.replace(/\s+/g, '')).toBe('Search⌘K');
        const caps = [...button.querySelectorAll('[data-slot="keycap"]')];
        expect(caps.length).toBeGreaterThan(0);
        caps.forEach((cap) => expect(cap.closest('[aria-hidden="true"]')).not.toBeNull());
        expect(button.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
        button.click();
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('draws no keycaps without keys', async () => {
        const wrapper = mount(ResultWindowTrigger, { props: { label: 'Search' } });
        mounted.push(wrapper as unknown as VueWrapper);
        expect(wrapper.find('[data-slot="keycap"]').exists()).toBe(false);
        expect(wrapper.text()).toBe('Search');
    });
});
