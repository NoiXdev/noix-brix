import { Profiler, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import * as barrel from '../../index';
import { UiLabelsProvider } from '../../index';
import { Dialog } from '../dialog';
import { ResultWindow, type ResultWindowProps } from './ResultWindow';
import { ResultWindowTrigger } from './ResultWindowTrigger';
import type { ResultSection } from './results';

installDomShims();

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

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

type Props = Partial<ResultWindowProps> & Record<string, unknown>;

/**
 * Mounts a controlled window, as the Vue suite mounts one with `open` and `query` given, and
 * hands back the three callbacks (the Vue `emitted` record) and a `setProps` that re-renders
 * with the props merged, as `wrapper.setProps` does.
 */
async function mountWindow(props: Props = {}) {
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    const onQueryChange = vi.fn();
    let current: Props = {
        open: true,
        sections,
        query: '',
        onSelect,
        onOpenChange,
        onQueryChange,
        ...props,
    };
    const result = render(<ResultWindow {...(current as ResultWindowProps)} />);
    await settle();
    return {
        onSelect,
        onOpenChange,
        onQueryChange,
        async setProps(next: Props) {
            current = { ...current, ...next };
            result.rerender(<ResultWindow {...(current as ResultWindowProps)} />);
            await settle();
        },
    };
}

const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    document.body.querySelector<T>(selector);
const qa = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)];
const field = () => q<HTMLInputElement>('[data-slot="input"]')!;
const panel = () => q('[role="dialog"]')!;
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
    fireEvent.keyDown(field(), { key });
    await settle();
}

/** Puts `scrollIntoView` in place for the body, and back as it was found afterwards. */
async function withScroll(scroll: unknown, body: () => Promise<void>) {
    const had = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
    if (scroll === undefined) {
        // @ts-expect-error removed on purpose: the DOM this case stands for has none
        delete Element.prototype.scrollIntoView;
    } else {
        Element.prototype.scrollIntoView = scroll as Element['scrollIntoView'];
    }
    try {
        await body();
    } finally {
        if (had) Object.defineProperty(Element.prototype, 'scrollIntoView', had);
    }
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

        // Task pin: a section with no rows takes no place in the selection either.
        it('walks past a section with no rows, as though it were not there', async () => {
            await mountWindow({
                sections: [
                    sections[0]!,
                    { key: 'empty', heading: 'Nothing here', rows: [] },
                    sections[1]!,
                ],
            });

            await press('ArrowDown');
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Settings');
            expect(qa('[role="group"]')).toHaveLength(2);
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
            const win = await mountWindow();
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Wheel delivered');

            // The target was flat index 1 and is now index 0, under a different row id: an
            // implementation that remembered the position would select `Chain` instead.
            await win.setProps({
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

            expect(selectedRow()?.textContent).toContain('Wheel (refreshed)');
        });

        // Task pin: a query that changes under a highlighted row keeps the row while the answer
        // still holds what it opens, and falls to the first row once it does not.
        it('keeps the highlighted row through a query change, and falls back when it is gone', async () => {
            const win = await mountWindow();
            await press('ArrowDown');
            expect(selectedRow()?.textContent).toContain('Wheel delivered');

            await win.setProps({ query: 'whe' });
            expect(selectedRow()?.textContent).toContain('Wheel delivered');
            expect(selectedRow()?.querySelector('mark')?.textContent).toBe('Whe');

            await win.setProps({ query: 'set', sections: [sections[1]!] });
            expect(selectedRow()?.textContent).toContain('Settings');
            expect(
                rows().filter((row) => row.getAttribute('aria-selected') === 'true'),
            ).toHaveLength(1);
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
                vi.spyOn(console, 'error').mockImplementation(() => {});
                await mountWindow({ sections: awkward });
                const ids = [...rows(), ...qa('[data-slot="result-heading"]')].map((el) => el.id);

                expect(new Set(ids).size).toBe(ids.length);
                expect(ids.every((id) => id !== '' && !/\s/.test(id))).toBe(true);
            });

            it('points the active descendant at the row that is highlighted, in every position', async () => {
                vi.spyOn(console, 'error').mockImplementation(() => {});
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
                vi.spyOn(console, 'error').mockImplementation(() => {});
                await mountWindow({ sections: awkward });
                const names = qa('[role="group"]').map(
                    (group) =>
                        document.getElementById(group.getAttribute('aria-labelledby') ?? '')
                            ?.textContent,
                );

                expect(names.map((name) => name?.trim())).toEqual(['People', 'Orders']);
            });

            it('scrolls the row it lands on, not the first row with the same id', async () => {
                vi.spyOn(console, 'error').mockImplementation(() => {});
                const scroll = vi.fn();
                await withScroll(scroll, async () => {
                    await mountWindow({ sections: awkward });
                    await press('ArrowDown');
                    await press('ArrowDown');
                    expect((scroll.mock.contexts.at(-1) as HTMLElement).textContent).toContain(
                        'Seven the order',
                    );
                });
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
            await withScroll(scroll, async () => {
                await mountWindow();
                await press('ArrowDown');

                expect(scroll).toHaveBeenCalledTimes(1);
                expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
                expect((scroll.mock.contexts[0] as HTMLElement).id).toBe(selectedRow()?.id);
            });
        });

        it('moves without error where the DOM cannot scroll', async () => {
            await withScroll(undefined, async () => {
                await mountWindow();
                await press('ArrowDown');
                expect(selectedRow()?.textContent).toContain('Wheel delivered');
            });
        });

        it('does not open a row on the Enter that commits a composition', async () => {
            const win = await mountWindow();
            fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
            await settle();

            expect(win.onSelect).not.toHaveBeenCalled();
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
            const win = await mountWindow();
            await press('ArrowDown');

            await win.setProps({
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

            expect(selectedRow()?.textContent).toContain('First of other');
            expect(selectedRow()?.getAttribute('data-slot')).toBe('result-row');
            expect(
                rows().filter((row) => row.getAttribute('aria-selected') === 'true'),
            ).toHaveLength(1);
        });

        it('emits the opens of the selected row on Enter', async () => {
            const win = await mountWindow();
            await press('ArrowDown');
            await press('Enter');

            expect(win.onSelect.mock.calls).toEqual([['/orders/2042', wheel]]);
        });

        it('emits the opens of a row that is clicked', async () => {
            const win = await mountWindow();
            fireEvent.click(rowAt(2));
            await settle();

            expect(win.onSelect.mock.calls).toEqual([['/settings', settings]]);
        });

        it('passes the chosen row as the second argument of select', async () => {
            // Two rows open the same thing: the row tells them apart, and it is the caller's object.
            const twin = { id: 'r3', label: 'Frame (copy)', opens: '/orders/2041' };
            const win = await mountWindow({
                sections: [{ key: 'records', heading: 'Records', rows: [frame, twin] }],
            });
            await press('ArrowDown');
            await press('Enter');
            const [opens, row] = win.onSelect.mock.calls[0]!;
            expect(opens).toBe('/orders/2041');
            expect(row).toBe(twin);

            fireEvent.click(rowAt(0));
            await settle();
            expect(win.onSelect.mock.calls[1]![1]).toBe(frame);
        });

        it('selects the row the pointer moves over', async () => {
            await mountWindow();
            fireEvent.pointerMove(rowAt(2));
            await settle();

            expect(selectedRow()).toBe(rowAt(2));
        });

        // Reddened by setting the selection on every pointer move: each pixel over a row then
        // re-rendered the window, where the Vue refs are assigned equal values and trigger nothing.
        it('renders nothing new while the pointer moves over the row already selected', async () => {
            const commits = vi.fn();
            render(
                <Profiler id="window" onRender={commits}>
                    <ResultWindow open sections={sections} query="" />
                </Profiler>,
            );
            await settle();
            fireEvent.pointerMove(rowAt(1));
            await settle();
            const settled = commits.mock.calls.length;

            fireEvent.pointerMove(rowAt(1));
            fireEvent.pointerMove(rowAt(1));
            await settle();
            expect(commits.mock.calls.length).toBe(settled);
            expect(selectedRow()).toBe(rowAt(1));
        });

        // Reddened by dropping the `false` from `choose()`.
        it('asks to close with the selection, on Enter and on a click alike', async () => {
            const win = await mountWindow();
            await press('Enter');
            expect(win.onSelect.mock.calls).toEqual([['/orders/2041', frame]]);
            expect(win.onOpenChange.mock.calls).toEqual([[false]]);

            fireEvent.click(rowAt(2));
            await settle();
            expect(win.onSelect.mock.calls).toEqual([
                ['/orders/2041', frame],
                ['/settings', settings],
            ]);
            expect(win.onOpenChange.mock.calls).toEqual([[false], [false]]);
        });

        it('asks to close once the held Enter is released, with the selection', async () => {
            const win = await mountWindow({ pending: true });
            await press('Enter');
            expect(win.onOpenChange).not.toHaveBeenCalled();

            await win.setProps({ pending: false });
            expect(win.onSelect.mock.calls).toEqual([['/orders/2041', frame]]);
            expect(win.onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('asks to close nothing when Enter finds no row', async () => {
            const win = await mountWindow({ sections: [] });
            await press('Enter');

            expect(win.onOpenChange).not.toHaveBeenCalled();
        });

        it('emits nothing on Enter when there are no rows', async () => {
            const win = await mountWindow({ sections: [] });
            await press('Enter');

            expect(win.onSelect).not.toHaveBeenCalled();
        });

        // Task pin: sections that are all empty are no rows too, and the arrows do nothing.
        it('emits nothing and moves nowhere when every section is empty', async () => {
            const win = await mountWindow({
                sections: [
                    { key: 'a', heading: 'A', rows: [] },
                    { key: 'b', heading: 'B', rows: [] },
                ],
            });
            await press('ArrowDown');
            await press('ArrowUp');
            await press('Enter');

            expect(rows()).toHaveLength(0);
            expect(field().hasAttribute('aria-activedescendant')).toBe(false);
            expect(win.onSelect).not.toHaveBeenCalled();
            expect(win.onOpenChange).not.toHaveBeenCalled();
        });
    });

    describe('pending', () => {
        it('holds Enter while pending, and emits the selection once pending clears', async () => {
            const win = await mountWindow({ pending: true });

            await press('Enter');
            expect(win.onSelect).not.toHaveBeenCalled();

            // The new answer arrives with a different row first: that is what is opened.
            await win.setProps({
                pending: false,
                sections: [
                    {
                        key: 'new',
                        heading: 'New',
                        rows: [fresh],
                    },
                ],
            });

            expect(win.onSelect.mock.calls).toEqual([['/fresh', fresh]]);
        });

        it('does not emit on its own when pending clears without an Enter', async () => {
            const win = await mountWindow({ pending: true });
            await win.setProps({ pending: false });

            expect(win.onSelect).not.toHaveBeenCalled();
        });

        it('opens the held selection once, not on every later change', async () => {
            const win = await mountWindow({ pending: true });
            await press('Enter');
            await win.setProps({ pending: false });
            await win.setProps({ pending: true });
            await win.setProps({ pending: false });

            expect(win.onSelect).toHaveBeenCalledTimes(1);
        });

        // Reddened by not forgetting the held Enter on close: it then survives the close and opens
        // a record the person never chose on the next answer.
        it('forgets a held Enter when the window closes, and opens nothing on the next answer', async () => {
            const win = await mountWindow({ pending: true });
            await press('Enter');
            await win.setProps({ open: false });
            await win.setProps({ open: true, pending: false });

            expect(win.onSelect).not.toHaveBeenCalled();
            expect(win.onOpenChange).not.toHaveBeenCalled();
        });

        // Reddened by releasing the held Enter before the close is seen: with `open` and `pending`
        // turning false in one update, the release then chose a row in a window already closed.
        it('opens nothing when the window closes in the same update that clears pending', async () => {
            const win = await mountWindow({ pending: true });
            await press('Enter');
            await win.setProps({ open: false, pending: false });

            expect(win.onSelect).not.toHaveBeenCalled();
            expect(win.onOpenChange).not.toHaveBeenCalled();

            // And the Enter is gone, not waiting: a reopen with a later answer opens nothing.
            await win.setProps({ open: true, pending: true });
            await win.setProps({ pending: false });
            expect(win.onSelect).not.toHaveBeenCalled();
        });

        it('does not open a row from an answer that failed', async () => {
            const win = await mountWindow({ pending: true });
            await press('Enter');
            await win.setProps({ pending: false, failed: true });

            expect(win.onSelect).not.toHaveBeenCalled();
        });

        // Task pin: a held Enter on an answer that lands empty opens nothing and asks nothing.
        it('opens nothing when the held Enter meets an empty answer', async () => {
            const win = await mountWindow({ pending: true });
            await press('Enter');
            await win.setProps({ pending: false, sections: [] });

            expect(win.onSelect).not.toHaveBeenCalled();
            expect(win.onOpenChange).not.toHaveBeenCalled();
        });
    });

    describe('search', () => {
        afterEach(() => vi.useRealTimers());

        /**
         * Mounts on real timers (the dialog settles on them), then takes the clock over. The query
         * is owned by a parent that echoes every change, as a caller binding `query` does.
         */
        async function mountSearching(props: Props = {}) {
            vi.useRealTimers();
            const onSearch = vi.fn();
            const onSelect = vi.fn();
            const onOpenChange = vi.fn();
            const control: { setQuery?: (query: string) => void } = {};
            function Echo(extra: Props) {
                const [query, setQuery] = useState(String(extra.query ?? ''));
                control.setQuery = setQuery;
                return (
                    <ResultWindow
                        {...({
                            open: true,
                            sections,
                            onSearch,
                            onSelect,
                            onOpenChange,
                            ...extra,
                        } as ResultWindowProps)}
                        query={query}
                        onQueryChange={setQuery}
                    />
                );
            }
            const result = render(<Echo {...props} />);
            await settle();
            vi.useFakeTimers();
            return {
                onSearch,
                onSelect,
                onOpenChange,
                setProps: (next: Props) =>
                    act(() => result.rerender(<Echo {...props} {...next} />)),
                setQuery: (query: string) => act(() => control.setQuery!(query)),
                unmount: () => result.unmount(),
            };
        }

        const type = (text: string) => fireEvent.change(field(), { target: { value: text } });
        const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

        it('emits search once, debounce ms after the last typed change', async () => {
            const win = await mountSearching();
            type('wh');
            advance(100);
            type('whe');
            advance(249);
            expect(win.onSearch).not.toHaveBeenCalled();
            advance(1);
            expect(win.onSearch.mock.calls).toEqual([['whe']]);
            advance(1000);
            expect(win.onSearch.mock.calls).toEqual([['whe']]);

            win.unmount();
            const quick = await mountSearching({ debounce: 100 });
            type('whe');
            advance(99);
            expect(quick.onSearch).not.toHaveBeenCalled();
            advance(1);
            expect(quick.onSearch.mock.calls).toEqual([['whe']]);
        });

        it('emits search with the trimmed query', async () => {
            const win = await mountSearching();
            type('  whe ');
            advance(250);
            expect(win.onSearch.mock.calls).toEqual([['whe']]);
        });

        it('emits search when the window keeps its own query', async () => {
            vi.useRealTimers();
            const onSearch = vi.fn();
            render(<ResultWindow open sections={sections} defaultQuery="fr" onSearch={onSearch} />);
            await settle();
            vi.useFakeTimers();
            type('fra');
            advance(250);
            type('');
            expect(onSearch.mock.calls).toEqual([['fra'], ['']]);
        });

        it('emits no search under minQuery', async () => {
            const win = await mountSearching({ minQuery: 3 });
            type('wh');
            advance(1000);
            expect(win.onSearch).not.toHaveBeenCalled();

            win.unmount();
            const plain = await mountSearching();
            type('w');
            advance(250);
            expect(plain.onSearch.mock.calls).toEqual([['w']]);
        });

        it('emits an empty search at once when the query is cleared', async () => {
            const win = await mountSearching();
            type('whe');
            type('');
            expect(win.onSearch.mock.calls).toEqual([['']]);
            advance(1000);
            // The waiting `whe` was dropped, and a space on an empty field is no second emptying.
            type(' ');
            advance(1000);
            expect(win.onSearch.mock.calls).toEqual([['']]);
        });

        it('emits nothing on open', async () => {
            const win = await mountSearching({ open: false, query: 'frame' });
            win.setProps({ open: true });
            advance(1000);
            expect(win.onSearch).not.toHaveBeenCalled();
        });

        it('drops a waiting search on close, on unmount and on a query set from outside', async () => {
            const closing = await mountSearching();
            type('whe');
            closing.setProps({ open: false });
            advance(1000);
            expect(closing.onSearch).not.toHaveBeenCalled();
            closing.unmount();

            const leaving = await mountSearching();
            type('whe');
            leaving.unmount();
            advance(1000);
            expect(leaving.onSearch).not.toHaveBeenCalled();

            const reset = await mountSearching();
            type('wheel');
            reset.setQuery('');
            advance(1000);
            expect(reset.onSearch).not.toHaveBeenCalled();
        });

        it('Enter while a search waits sends it at once and opens nothing', async () => {
            const win = await mountSearching();
            type('whe');
            fireEvent.keyDown(field(), { key: 'Enter' });
            expect(win.onSearch.mock.calls).toEqual([['whe']]);
            expect(win.onSelect).not.toHaveBeenCalled();
            expect(win.onOpenChange).not.toHaveBeenCalled();
            advance(1000);
            expect(win.onSearch.mock.calls).toEqual([['whe']]);

            // With nothing waiting, Enter opens the selected row as before.
            fireEvent.keyDown(field(), { key: 'Enter' });
            expect(win.onSelect).toHaveBeenCalledTimes(1);
            expect(win.onOpenChange.mock.calls).toEqual([[false]]);
        });

        const answered = [{ key: 'new', heading: 'New', rows: [fresh] }];
        const enter = (repeat = false) => fireEvent.keyDown(field(), { key: 'Enter', repeat });

        // Fails if: Enter in the debounce and Enter in flight go by two rules again.
        it('holds the Enter that sent a waiting search, and opens its answer', async () => {
            const win = await mountSearching();
            type('whe');
            enter();
            win.setProps({ pending: true });
            expect(win.onSelect).not.toHaveBeenCalled();
            win.setProps({ pending: false, sections: answered });
            expect(win.onSelect.mock.calls).toEqual([['/fresh', fresh]]);
            expect(win.onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('holds it for a caller that sets no pending, until other rows arrive', async () => {
            const win = await mountSearching();
            type('whe');
            enter();
            // The same rows in a fresh array, and a list cleared first, are no answer.
            win.setProps({ sections: structuredClone(sections) });
            win.setProps({ sections: [] });
            expect(win.onSelect).not.toHaveBeenCalled();
            win.setProps({ sections: answered });
            expect(win.onSelect.mock.calls).toEqual([['/fresh', fresh]]);
        });

        it('forgets a held Enter when the person types on', async () => {
            const win = await mountSearching({ pending: true });
            enter();
            type('whe');
            win.setProps({ pending: false, sections: answered });
            expect(win.onSelect).not.toHaveBeenCalled();
        });

        it('forgets it when the answer failed or found nothing', async () => {
            for (const end of [{ failed: true }, { sections: [] }]) {
                const win = await mountSearching();
                type('whe');
                enter();
                win.setProps({ pending: true });
                win.setProps({ pending: false, ...end });
                win.setProps({ failed: false, sections: answered });
                expect(win.onSelect).not.toHaveBeenCalled();
                win.unmount();
            }
        });

        it('takes the repeats of a key kept down as the one Enter', async () => {
            const win = await mountSearching();
            type('whe');
            enter();
            enter(true);
            expect(win.onSelect).not.toHaveBeenCalled();
        });

        it('holds no Enter with holdEnter off, in the debounce or in flight', async () => {
            const win = await mountSearching({ holdEnter: false });
            type('whe');
            enter();
            expect(win.onSearch.mock.calls).toEqual([['whe']]);
            win.setProps({ pending: true });
            enter();
            win.setProps({ pending: false, sections: answered });
            expect(win.onSelect).not.toHaveBeenCalled();
        });

        it('leaves Enter alone when no search listener is given', async () => {
            const win = await mountSearching({ onSearch: undefined });
            type('whe');
            fireEvent.keyDown(field(), { key: 'Enter' });
            // Nothing waits, so Enter opens the selected row exactly as it did before `onSearch`.
            expect(win.onSelect.mock.calls).toEqual([['/orders/2041', frame]]);
            expect(win.onOpenChange.mock.calls).toEqual([[false]]);
            advance(1000);
            expect(win.onSearch).not.toHaveBeenCalled();
        });

        it('holds Enter while pending with no search listener, and opens when the rows arrive', async () => {
            vi.useRealTimers();
            const onSelect = vi.fn();
            const control: { answer?: () => void } = {};
            // The caller starts its own request from the query and says so with `pending`.
            function Caller() {
                const [query, setQuery] = useState('');
                const [pending, setPending] = useState(false);
                const [rows, setRows] = useState(sections);
                control.answer = () => {
                    setPending(false);
                    setRows([{ key: 'new', heading: 'New', rows: [fresh] }]);
                };
                return (
                    <ResultWindow
                        open
                        sections={rows}
                        query={query}
                        pending={pending}
                        onSelect={onSelect}
                        onQueryChange={(next) => {
                            setQuery(next);
                            setPending(true);
                        }}
                    />
                );
            }
            render(<Caller />);
            await settle();
            vi.useFakeTimers();
            type('fre');
            fireEvent.keyDown(field(), { key: 'Enter' });
            expect(onSelect).not.toHaveBeenCalled();

            act(() => control.answer!());
            expect(onSelect.mock.calls).toEqual([['/fresh', fresh]]);
        });

        it('sends the empty search after the caller sets the query back to the typed value', async () => {
            const win = await mountSearching();
            type('whe');
            advance(250);
            // From outside: emptied, then given back exactly what was typed.
            win.setQuery('');
            win.setQuery('whe');
            type('');
            expect(win.onSearch.mock.calls).toEqual([['whe'], ['']]);
        });

        it('keeps a waiting search when the caller echoes an older typed value late', async () => {
            vi.useRealTimers();
            const onSearch = vi.fn();
            // A caller that echoes nothing at once: its echo is given by hand, after the next key.
            const windowWith = (query: string) => (
                <ResultWindow
                    open
                    sections={sections}
                    query={query}
                    onQueryChange={() => {}}
                    onSearch={onSearch}
                />
            );
            const result = render(windowWith(''));
            await settle();
            vi.useFakeTimers();
            type('a');
            type('ab');
            act(() => result.rerender(windowWith('a')));
            advance(250);
            expect(onSearch.mock.calls).toEqual([['ab']]);
        });

        it('sends nothing again for an edit that changes only white space', async () => {
            const win = await mountSearching();
            type('ab');
            advance(250);
            type('ab ');
            advance(1000);
            expect(win.onSearch.mock.calls).toEqual([['ab']]);
            // Nothing waits, so Enter opens the selected row.
            fireEvent.keyDown(field(), { key: 'Enter' });
            expect(win.onSelect).toHaveBeenCalledTimes(1);
        });

        it('opens nothing and sends nothing on Enter under minQuery', async () => {
            const win = await mountSearching({ minQuery: 3 });
            type('wh');
            fireEvent.keyDown(field(), { key: 'Enter' });
            advance(1000);
            expect(win.onSearch).not.toHaveBeenCalled();
            expect(win.onSelect).not.toHaveBeenCalled();
            expect(win.onOpenChange).not.toHaveBeenCalled();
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
            const win = await mountWindow();
            expect(field().getAttribute('aria-expanded')).toBe('true');
            expect(field().getAttribute('aria-controls')).toBe(q('[role="listbox"]')?.id);

            await win.setProps({ sections: [] });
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
            const win = await mountWindow();
            fireEvent.change(field(), { target: { value: 'whe' } });
            await settle();

            expect(win.onQueryChange.mock.calls).toEqual([['whe']]);
        });

        it('shows the query it is given', async () => {
            await mountWindow({ query: 'frame' });
            expect(field().value).toBe('frame');
        });

        it('keeps a query of its own when none is given', async () => {
            const win = await mountWindow({ query: undefined, defaultQuery: 'fr' });
            expect(field().value).toBe('fr');
            fireEvent.change(field(), { target: { value: 'fra' } });
            await settle();

            expect(field().value).toBe('fra');
            expect(win.onQueryChange.mock.calls).toEqual([['fra']]);
            expect(marks()).toEqual(['Fra']);

            function marks() {
                return qa('mark').map((mark) => mark.textContent);
            }
        });

        it('asks to close on Escape', async () => {
            const win = await mountWindow();
            fireEvent.keyDown(document, { key: 'Escape' });
            await settle();

            expect(win.onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('closes itself when it keeps its own open state', async () => {
            const onSelect = vi.fn();
            render(<ResultWindow defaultOpen sections={sections} onSelect={onSelect} />);
            await settle();
            await press('Enter');

            expect(onSelect.mock.calls).toEqual([['/orders/2041', frame]]);
            expect(q('[role="dialog"]')).toBeNull();
        });
    });

    describe('the live region', () => {
        it('announces the result count, and the count again when the answer changes', async () => {
            const win = await mountWindow();
            expect(status()?.getAttribute('role')).toBe('status');
            expect(status()?.getAttribute('aria-live')).toBe('polite');
            const region = status();
            expect(region?.textContent).toContain('Results: 3');

            await win.setProps({ sections: [sections[1]!] });

            // The same element, with new text: a region replaced is not announced.
            expect(status()).toBe(region);
            expect(region?.textContent).toContain('Results: 1');
            expect(region?.textContent).not.toContain('Results: 3');
        });

        it('announces a change of scope, once, and not an unchanged one', async () => {
            const win = await mountWindow();
            expect(status()?.textContent).not.toContain('Showing');

            await win.setProps({ sections: [sections[1]!] });
            expect(status()?.textContent).toContain('Showing: Pages');

            // Same headings, different rows: the scope did not change.
            await win.setProps({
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
            expect(status()?.textContent).toContain('Results: 2');
            expect(status()?.textContent).not.toContain('Showing');
        });

        it('announces the failure', async () => {
            const win = await mountWindow();
            await win.setProps({ failed: true });

            expect(status()?.textContent).toContain('The results could not be loaded');
        });

        it('announces the empty answer', async () => {
            const win = await mountWindow();
            await win.setProps({ sections: [] });

            expect(status()?.textContent).toContain('No results');
        });

        it('says nothing new while an answer is pending', async () => {
            const win = await mountWindow();
            const before = status()?.textContent;
            await win.setProps({ pending: true, sections: [] });

            expect(status()?.textContent).toBe(before);
        });
    });

    describe('copy and naming', () => {
        it('names the dialog from the registry and draws the hints and placeholder', async () => {
            await mountWindow();
            const dialog = panel();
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
            const title = document.getElementById(panel().getAttribute('aria-labelledby')!);

            expect(q('[role="listbox"]')?.getAttribute('aria-label')).toBeTruthy();
            expect(q('[role="listbox"]')?.getAttribute('aria-label')).not.toBe(title?.textContent);
        });

        it('takes every piece of fixed copy from the registry, none of it English in German', async () => {
            render(
                <UiLabelsProvider
                    labels={{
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
                    }}
                >
                    <ResultWindow open sections={sections} query="" />
                </UiLabelsProvider>,
            );
            await settle();

            const dialog = panel();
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

            expect(panel().hasAttribute('aria-describedby')).toBe(false);
            expect(warn.mock.calls.some((args) => String(args[0]).includes('Description'))).toBe(
                false,
            );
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
            await mountWindow({ magnifier: <span data-testid="mine">find</span> });
            expect(q('[data-testid="mine"]')).not.toBeNull();
            expect(q('[data-testid="result-magnifier"] svg')).toBeNull();
        });

        // A Vue slot that renders nothing falls back to its default; so does a node that is nothing.
        it('draws the glyph for a magnifier that holds nothing', async () => {
            await mountWindow({ magnifier: null });
            expect(q('[data-testid="result-magnifier"] svg')).not.toBeNull();
        });

        it('is not reachable through the barrel under an icon name', () => {
            expect(Object.keys(barrel).filter((name) => name.endsWith('Icon'))).toEqual([]);
            expect(barrel.ResultWindow).toBe(ResultWindow);
        });
    });

    // The fallthrough, as the Vue component's root gives it: through the surface onto the panel.
    describe('what a consumer can pass', () => {
        it('lands a data attribute and a test id on the panel', async () => {
            await mountWindow({ 'data-testid': 'mine', 'data-extra': 'yes' });
            expect(q('[data-testid="mine"]')).toBe(panel());
            expect(panel().getAttribute('data-extra')).toBe('yes');
        });

        it('lets a className of the consumer win over its own padding', async () => {
            await mountWindow({ className: 'p-4' });
            const tokens = panel().className.split(/\s+/);
            expect(tokens).toContain('p-4');
            expect(tokens).not.toContain('p-0');
            expect(tokens).toContain('overflow-hidden');
        });

        it('keeps its own data-slot values and the field’s whatever the consumer passes', async () => {
            await mountWindow({ 'data-slot': 'mine' });
            expect(panel().getAttribute('data-slot')).toBe('mine');
            expect(rows().every((row) => row.getAttribute('data-slot') === 'result-row')).toBe(
                true,
            );
            expect(qa('[data-slot="result-heading"]')).toHaveLength(2);
            expect(field().getAttribute('data-slot')).toBe('input');
        });

        it('erases nothing when a consumer prop arrives as undefined', async () => {
            const win = await mountWindow({
                role: undefined,
                'aria-labelledby': undefined,
                'data-state': undefined,
                className: undefined,
                pending: undefined,
                failed: undefined,
                magnifier: undefined,
            });
            expect(panel().getAttribute('role')).toBe('dialog');
            expect(panel().getAttribute('aria-labelledby')).toBeTruthy();
            expect(panel().getAttribute('data-state')).toBe('open');
            expect(panel().className).toContain('p-0');
            expect(q('[data-testid="result-magnifier"] svg')).not.toBeNull();
            expect(rows()).toHaveLength(3);
            // `pending: undefined` is the default false, so Enter is not held: it chooses at once.
            await press('Enter');
            expect(win.onSelect.mock.calls).toEqual([['/orders/2041', frame]]);
        });
    });
});

// Stage 3c: the window as the command palette (a minimum query, a loading row, leading visuals,
// a trailing word, a retry, the chosen row's inset ring, the trigger).
describe('ResultWindow as the command palette', () => {
    function WrenchGlyph({ className }: { className?: string }) {
        return <svg data-testid="wrench-glyph" className={className} />;
    }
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
        const { onSelect } = await mountWindow({ query: 'l', minQuery: 2 });
        expect(minHint()?.textContent?.trim()).toBe(HINT);
        expect(qa('[role="option"]')).toHaveLength(0);
        expect(status()?.textContent?.trim()).toBe(HINT);
        expect(field().getAttribute('aria-expanded')).toBe('false');
        await press('Enter');
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('draws the sections for an empty query and at the minimum', async () => {
        const { setProps } = await mountWindow({ query: '', minQuery: 2 });
        expect(rows()).toHaveLength(3);
        expect(minHint()).toBeNull();
        await setProps({ query: 'fr' });
        expect(rows()).toHaveLength(3);
        expect(minHint()).toBeNull();
    });

    // Fails if: an empty field over no rows claims that a search found nothing.
    it('shows the hint, not "No results", for an empty query with no rows', async () => {
        const { setProps } = await mountWindow({ query: ' ', minQuery: 2, sections: [] });
        expect(minHint()?.textContent?.trim()).toBe(HINT);
        expect(q('[data-testid="result-empty"]')).toBeNull();
        expect(status()?.textContent?.trim()).toBe(HINT);

        await setProps({ query: 'zz' });
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-empty"]')).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe('No results');

        await setProps({ query: '' });
        expect(minHint()).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe(HINT);
    });

    it('keeps the loading row, the failure and "No results" over an empty query', async () => {
        const { setProps } = await mountWindow({
            query: '',
            minQuery: 2,
            sections: [],
            pending: true,
        });
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-loading"]')).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe('');
        await setProps({ pending: false, failed: true });
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-failed"]')).not.toBeNull();
        expect(status()?.textContent?.trim()).toBe('The results could not be loaded');
        await setProps({ failed: false, minQuery: undefined });
        expect(minHint()).toBeNull();
        expect(q('[data-testid="result-empty"]')).not.toBeNull();
    });

    it('ignores a minimum that is not a positive integer', async () => {
        const { setProps } = await mountWindow({ query: 'l', minQuery: 0 });
        expect(rows()).toHaveLength(3);
        await setProps({ minQuery: 1.5 });
        expect(rows()).toHaveLength(3);
        expect(minHint()).toBeNull();
    });

    it('draws the loading row while pending and keeps the rows', async () => {
        const { setProps } = await mountWindow({ query: 'fr', pending: true });
        const loading = q('[data-testid="result-loading"]')!;
        expect(loading.getAttribute('aria-hidden')).toBe('true');
        expect(loading.textContent?.trim()).toBe('Searching…');
        const spinner = loading.querySelector('[data-slot="spinner"]')!;
        expect(spinner.classList.contains('size-3.5')).toBe(true);
        expect(spinner.classList.contains('text-primary')).toBe(true);
        expect(rows()).toHaveLength(3);
        expect(status()?.textContent).not.toContain('Searching');
        await setProps({ pending: false });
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
        expect(
            glyph.getAttribute('aria-hidden') ?? glyph.closest('[aria-hidden="true"]'),
        ).toBeTruthy();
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
        const trailing = () => rowAt(0).querySelector('[data-slot="result-trailing"]')!;
        expect(trailing().closest('[aria-hidden="true"]')).toBeNull();
        expect(trailing().querySelector('mark')).toBeNull();
        expect(trailing().classList.contains('text-accent-foreground')).toBe(true);
        await press('ArrowDown');
        expect(trailing().classList.contains('text-muted-foreground')).toBe(true);
    });

    it('rings the chosen row inset, and no other', async () => {
        await mountWindow();
        expect(rowAt(0).classList.contains('ring-inset')).toBe(true);
        expect(rowAt(0).classList.contains('ring-2')).toBe(true);
        expect(rowAt(0).classList.contains('ring-ring')).toBe(true);
        expect(rowAt(1).classList.contains('ring-2')).toBe(false);
    });

    it('offers a retry only with a listener, and keeps the focus in the field', async () => {
        const first = await mountWindow({ failed: true });
        expect(q('[data-slot="result-retry"]')).toBeNull();
        const onRetry = vi.fn();
        await first.setProps({ onRetry });
        const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
        expect(retry.getAttribute('type')).toBe('button');
        expect(retry.textContent?.trim()).toBe('Try again');
        expect(q('[data-testid="result-failed"]')!.contains(retry)).toBe(true);
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        retry.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
        fireEvent.click(retry);
        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    // A key as a browser delivers it: the keydown first, and the browser's own default action
    // (Tab moves the focus on, Enter on a button presses it) only when nothing prevented it.
    async function key(on: HTMLElement, name: 'Tab' | 'Enter' | ' ', next?: HTMLElement) {
        let delivered = fireEvent.keyDown(on, { key: name });
        // A button acts on Space at the key's release, and only if neither half was cancelled.
        if (name === ' ' && delivered) delivered = fireEvent.keyUp(on, { key: name });
        if (delivered) {
            if (name === 'Tab') act(() => next?.focus());
            else fireEvent.click(on);
        }
        await settle();
    }

    /** A caller that retries: the failure clears and a search is in flight. */
    function Retrying({ withDialog }: { withDialog: boolean }) {
        const [job, setJob] = useState(true);
        const [search, setSearch] = useState(true);
        const [failed, setFailed] = useState(true);
        const [pending, setPending] = useState(false);
        return (
            <>
                {withDialog ? (
                    <Dialog open={job} onOpenChange={setJob} title="Job #1042">
                        <p>On the bench.</p>
                    </Dialog>
                ) : null}
                <ResultWindow
                    open={search}
                    onOpenChange={setSearch}
                    sections={sections}
                    query="brake"
                    failed={failed}
                    pending={pending}
                    onRetry={() => {
                        setFailed(false);
                        setPending(true);
                    }}
                />
            </>
        );
    }

    for (const withDialog of [false, true]) {
        const where = withDialog ? ' over a Dialog' : '';
        it(`reaches the retry by Tab and keeps the focus in the field after Enter${where}`, async () => {
            render(<Retrying withDialog={withDialog} />);
            await settle();
            act(() => field().focus());
            const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
            await key(field(), 'Tab', retry);
            expect(document.activeElement).toBe(retry);
            await key(retry, 'Enter');
            expect(q('[data-slot="result-retry"]')).toBeNull();
            expect(document.activeElement).toBe(field());
        });

        it(`retries on Space and keeps the focus in the field${where}`, async () => {
            render(<Retrying withDialog={withDialog} />);
            await settle();
            act(() => field().focus());
            const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
            await key(field(), 'Tab', retry);
            await key(retry, ' ');
            expect(q('[data-slot="result-retry"]')).toBeNull();
            expect(document.activeElement).toBe(field());
        });

        it(`keeps the focus in the field after a pointer retry${where}`, async () => {
            render(<Retrying withDialog={withDialog} />);
            await settle();
            act(() => field().focus());
            const retry = q<HTMLButtonElement>('[data-slot="result-retry"]')!;
            const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
            retry.dispatchEvent(down);
            expect(down.defaultPrevented).toBe(true);
            fireEvent.click(retry);
            await settle();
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
        const view = await mountWindow({ failed: true, query: 'brake' });
        const failure = status()!.textContent!.trim();
        expect(failure).not.toBe('');
        await view.setProps({ failed: false, pending: true });
        expect(status()!.textContent!.trim()).toBe('');
        await view.setProps({ failed: true, pending: false });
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
        fireEvent.click(q<HTMLButtonElement>('[data-slot="result-retry"]')!);
        await settle();
        // Cleared for longer than a task, so a screen reader sees the sentence come back.
        expect(status()!.textContent!.trim()).toBe('');
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 150)));
        expect(texts).toEqual(['', failure]);
        expect(status()!.textContent!.trim()).toBe(failure);
    });

    it('clears the failure while a search is in flight with failed still set', async () => {
        const view = await mountWindow({ failed: true, query: 'brake' });
        const failure = status()!.textContent!.trim();
        await view.setProps({ failed: true, pending: true });
        expect(status()!.textContent!.trim()).toBe('');
        await view.setProps({ failed: true, pending: false });
        expect(status()!.textContent!.trim()).toBe(failure);
    });

    it('draws only the loading row while the first search is in flight', async () => {
        await mountWindow({ sections: [], query: 'brake', pending: true });
        expect(q('[data-testid="result-loading"]')).not.toBeNull();
        expect(q('[data-testid="result-empty"]')).toBeNull();
        expect(q('[role="listbox"]')).toBeNull();
    });

    it('counts characters, not code units, against the minimum', async () => {
        const view = await mountWindow({ minQuery: 2, query: '\u{1F6B2}' });
        expect(q('[data-testid="result-min-query"]')).not.toBeNull();
        await view.setProps({ query: '\u{1F6B2}\u{1F6B2}' });
        expect(q('[data-testid="result-min-query"]')).toBeNull();
    });

    it('leaves the dialog behind it open, and Escape then closes the dialog', async () => {
        function Host() {
            const [job, setJob] = useState(true);
            const [search, setSearch] = useState(true);
            return (
                <>
                    <Dialog open={job} onOpenChange={setJob} title="Job #1042">
                        <p>On the bench.</p>
                    </Dialog>
                    <ResultWindow open={search} onOpenChange={setSearch} sections={sections} />
                </>
            );
        }
        render(<Host />);
        await settle();
        expect(qa('[role="dialog"]')).toHaveLength(2);

        fireEvent.keyDown(field(), { key: 'Escape' });
        await settle();
        expect(qa('[role="dialog"]')).toHaveLength(1);
        expect(q('[role="dialog"]')!.textContent).toContain('Job #1042');

        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        await settle();
        expect(qa('[role="dialog"]')).toHaveLength(0);
    });
});

describe('ResultWindowTrigger', () => {
    it('names the trigger by its label, with the keycaps hidden', () => {
        const onClick = vi.fn();
        const ref = { current: null as HTMLButtonElement | null };
        render(
            <ResultWindowTrigger ref={ref} label="Search" keys={['⌘', 'K']} onClick={onClick} />,
        );
        const button = q<HTMLButtonElement>('button')!;
        expect(ref.current).toBe(button);
        expect(button.getAttribute('type')).toBe('button');
        expect(button.textContent?.replace(/\s+/g, '')).toBe('Search⌘K');
        const caps = [...button.querySelectorAll('[data-slot="keycap"]')];
        expect(caps.length).toBeGreaterThan(0);
        caps.forEach((cap) => expect(cap.closest('[aria-hidden="true"]')).not.toBeNull());
        expect(button.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
        fireEvent.click(button);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('draws no keycaps without keys', () => {
        render(<ResultWindowTrigger label="Search" />);
        expect(q('[data-slot="keycap"]')).toBeNull();
        expect(q('button')!.textContent).toBe('Search');
    });
});
