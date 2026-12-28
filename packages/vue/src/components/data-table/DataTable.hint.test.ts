import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { DataTableColumn } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { resetSkipWindow } from '../tooltip/skipWindow';
import DataTable from './DataTable.vue';

// A column's `hint` (issue #267's approved page): an info button in its head, sortable or not,
// whose tooltip says the hint on hover, keyboard focus and a press, and a muted second line under
// the field's label on a card. The React package's `DataTable.hint.test.tsx` holds the same cases
// by name.

const mounted: VueWrapper[] = [];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    resetSkipWindow();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

interface Month {
    id: number;
    mechanic: string;
    bench: string;
    hours: number;
    parts: number;
    amount: number;
}

const rows: Month[] = [
    { id: 1, mechanic: 'Ines', bench: 'Bench 1', hours: 142, parts: 1210, amount: 9230 },
    { id: 2, mechanic: 'Pavel', bench: 'Bench 2', hours: 128, parts: 940, amount: 8320 },
];

/** The columns with no hint at all: the shape every case of the pin draws. */
const plainColumns: DataTableColumn[] = [
    { key: 'mechanic', label: 'Mechanic', sortable: true },
    { key: 'bench', label: 'Bench' },
    {
        key: 'hours',
        label: 'Hours',
        align: 'right',
        sortChoices: [
            { column: 'hours', label: 'Hours' },
            { column: 'amount', label: 'Amount' },
        ],
    },
    { key: 'parts', label: 'Parts', align: 'right' },
    { key: 'amount', label: 'Amount', align: 'right', sortable: true },
];

const cells = {
    'cell:mechanic': ({ row }: { row: Month }) => row.mechanic,
    'cell:bench': ({ row }: { row: Month }) => row.bench,
    'cell:hours': ({ row }: { row: Month }) => String(row.hours),
    'cell:parts': ({ row }: { row: Month }) => String(row.parts),
    'cell:amount': ({ row }: { row: Month }) => String(row.amount),
};

function tableProps(props: Record<string, unknown>) {
    return {
        'aria-label': 'Hours this month',
        columns: plainColumns,
        rows,
        rowKey: (row: Month) => row.id,
        sort: { column: 'amount', direction: 'desc' },
        columnMenu: false,
        ...props,
    };
}

/** A viewport 375px wide, for the card list (`cardsBelow`). */
function phone(): void {
    vi.stubGlobal('matchMedia', (media: string) => ({
        matches: /max-width/.test(media) || /min-width:\s*(\d+)px/.exec(media)?.[1] === '0',
        media,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
    }));
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

describe('DataTable, a column without hint', () => {
    // Fails if: a table whose columns carry no hint draws anything other than it drew before the
    // hint arrived, in the browser or on a server. The figures are the hashes of main's output.
    it('draws the same markup as before the hint arrived', async () => {
        const drawn: Record<string, string> = {};
        for (const [name, extra] of Object.entries({
            plain: {},
            flush: { flush: true, stickySurface: 'card' },
            sorted: { sort: { column: 'hours', direction: 'asc' } },
            cards: { cardsBelow: 'md', cardTitleColumn: 'mechanic' },
        })) {
            if (name === 'cards') phone();
            const wrapper = mount(DataTable as never, {
                attachTo: document.body,
                props: tableProps(extra) as never,
                slots: cells as never,
            });
            mounted.push(wrapper);
            await nextTick();
            drawn[name] = sha(wrapper.html());
            if (name === 'cards')
                expect(wrapper.find('[data-slot="data-table-card-fields"]').exists()).toBe(true);
            drawn[`${name} server`] = sha(
                await renderToString(
                    createSSRApp(() => h(DataTable as never, tableProps(extra) as never, cells)),
                ),
            );
            wrapper.unmount();
            mounted.splice(0);
            document.body.innerHTML = '';
        }
        await flushPromises();
        expect(drawn).toMatchInlineSnapshot(`
          {
            "cards": "bb890bf0da4bbd4b",
            "cards server": "61be0310f9445e0d",
            "flush": "9916ef1aaf1c6e94",
            "flush server": "c0d4dbcf0954d8f2",
            "plain": "a6813b9d198376ac",
            "plain server": "c61f9b8e30a24494",
            "sorted": "b673485025684096",
            "sorted server": "7bad5d5bdeb855d6",
          }
        `);
    });
});

/** The hinted columns: a plain head, a sortable one, an end-aligned one and a menu head. */
const hinted: DataTableColumn[] = [
    { key: 'mechanic', label: 'Mechanic', sortable: true },
    { key: 'bench', label: 'Bench' },
    {
        key: 'hours',
        label: 'Hours',
        align: 'right',
        hint: 'Hours booked on a job, in quarter hours',
        sortChoices: [
            { column: 'hours', label: 'Hours' },
            { column: 'amount', label: 'Amount' },
        ],
    },
    { key: 'parts', label: 'Parts', align: 'right', hint: 'Parts at cost, before VAT' },
    {
        key: 'amount',
        label: 'Amount',
        align: 'right',
        sortable: true,
        hint: 'Net charges transferred this month, before VAT',
    },
    { key: 'note', label: 'Note', sortable: true, hint: 'The last word on the job' },
];

const AMOUNT_HINT = 'Net charges transferred this month, before VAT';

function mountHinted(props: Record<string, unknown> = {}) {
    const onSort = vi.fn();
    const wrapper = mount(DataTable as never, {
        attachTo: document.body,
        props: tableProps({
            columns: hinted,
            'onUpdate:sort': onSort,
            ...props,
        }) as never,
        slots: { ...cells, 'cell:note': () => '' } as never,
    });
    mounted.push(wrapper);
    return { wrapper, onSort };
}

const head = (key: string): HTMLElement => {
    const heads = Array.from(document.querySelectorAll<HTMLElement>('thead th'));
    const index = hinted.findIndex((column) => column.key === key);
    return heads[index]!;
};
const hintIn = (key: string) =>
    head(key).querySelector<HTMLElement>('[data-slot="data-table-hint"]');
const sortIn = (key: string) =>
    head(key).querySelector<HTMLElement>('[data-slot="data-table-sort"]')!;
const tip = () => document.querySelector<HTMLElement>('[data-slot="tooltip"]');
/** The document's polite live region, which a press-opened hint is said through; one per page. */
const status = () => document.querySelector<HTMLElement>('[data-brix-live="polite"]');

/**
 * What an element's accessible name is made of, as far as these parts draw it: the text it holds
 * outside anything hidden from assistive technology, the `aria-label`s inside it, and what an
 * `aria-labelledby` inside it points at. The hint must never be in it.
 */
function nameOf(el: HTMLElement): string {
    const parts: string[] = [];
    const walk = (node: Node): void => {
        if (node instanceof HTMLElement) {
            if (node.getAttribute('aria-hidden') === 'true' || node.hidden) return;
            const label = node.getAttribute('aria-label');
            if (label) {
                parts.push(label);
                return;
            }
            for (const id of (node.getAttribute('aria-labelledby') ?? '').split(' ')) {
                if (id) parts.push(document.getElementById(id)?.textContent ?? '');
            }
        } else if (node.nodeType === Node.TEXT_NODE) {
            parts.push(node.textContent ?? '');
        }
        node.childNodes.forEach(walk);
    };
    walk(el);
    return parts.join(' ');
}

async function press(el: HTMLElement): Promise<void> {
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();
}

describe('DataTable, a column with hint', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    // Fails if: a hinted head draws no button, or names it otherwise than "About {label}" (1-1 A,
    // 1-2 A, 2-1 A), or a head without hint draws one.
    it('draws an info button named "About {label}" in every hinted head, sortable or not', () => {
        mountHinted();
        expect(hintIn('mechanic')).toBeNull();
        expect(hintIn('bench')).toBeNull();
        for (const [key, label] of [
            ['hours', 'Hours'],
            ['parts', 'Parts'],
            ['amount', 'Amount'],
            ['note', 'Note'],
        ] as const) {
            const button = hintIn(key)!;
            expect(button.tagName).toBe('BUTTON');
            expect(button.getAttribute('type')).toBe('button');
            expect(button.getAttribute('aria-label')).toBe(`About ${label}`);
            expect(button.querySelector('svg')?.getAttribute('class')).toContain('size-3.5');
        }
        // A plain head is the label and the button in one run.
        const run = hintIn('parts')!.parentElement!;
        expect(run.className).toBe('inline-flex items-center gap-1 align-middle');
        expect(run.textContent).toBe('Parts');
        expect(head('parts').hasAttribute('aria-sort')).toBe(false);
    });

    // Fails if: the name does not come from the label contract's `tableColumnHint`.
    it('takes the name from tableColumnHint', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ tableColumnHint: 'What is {label}?' });
                return () =>
                    h(DataTable as never, tableProps({ columns: hinted }) as never, {
                        ...cells,
                        'cell:note': () => '',
                    });
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        expect(hintIn('amount')!.getAttribute('aria-label')).toBe('What is Amount?');
    });

    // Fails if: the hint is not the button's description on keyboard focus (2-1 A), or the sort
    // button is described by it too (2-2 A).
    it("says the hint as the button's description, and leaves the sort button undescribed", async () => {
        mountHinted();
        hintIn('amount')!.focus();
        await vi.advanceTimersByTimeAsync(0);
        await flushPromises();
        expect(tip()?.textContent).toContain(AMOUNT_HINT);
        const described = hintIn('amount')!.getAttribute('aria-describedby')!;
        expect(document.getElementById(described)?.textContent).toBe(AMOUNT_HINT);
        expect(sortIn('amount').hasAttribute('aria-describedby')).toBe(false);
        expect(sortIn('amount').textContent?.replace(/[▲▼↕]/g, '').trim()).toBe('Amount');
        // Its live region stays empty for a focus: only a press is said (5-1 A).
        expect(status()?.textContent).toBe('');
    });

    // Fails if: the glyph is not a tab stop of its own after the sort button (1-2 A).
    it('is a second tab stop in a sortable head, after the sort button', () => {
        mountHinted();
        const stops = Array.from(head('amount').querySelectorAll<HTMLElement>('button')).filter(
            (button) => button.tabIndex >= 0,
        );
        expect(stops).toEqual([sortIn('amount'), hintIn('amount')]);
    });

    // Fails if: a press on the glyph sorts, or the rest of the cell stops sorting (3-1 A).
    it('keeps the whole cell sorting, and a press on the glyph does not sort', async () => {
        const { onSort } = mountHinted();
        await press(hintIn('amount')!);
        expect(onSort).not.toHaveBeenCalled();
        sortIn('amount').click();
        await flushPromises();
        expect(onSort).toHaveBeenCalledTimes(1);
        expect(sortIn('amount').className).toContain('w-full');
        expect(sortIn('amount').parentElement!.className).toBe('grid *:col-start-1 *:row-start-1');
    });

    // Fails if: the layer over the sort button takes the pointer, or its copies are read, or they
    // carry other classes than what they copy, which would move the glyph off the gap (3-1 A).
    it('draws the glyph over the sort button, in a gap between the label and the mark', () => {
        mountHinted({ sort: { column: 'hours', direction: 'asc' } });
        const gap = sortIn('amount').querySelector<HTMLElement>(
            '[data-slot="data-table-hint-gap"]',
        )!;
        expect(gap.getAttribute('aria-hidden')).toBe('true');
        expect(gap.className).toBe('w-6 flex-none');
        expect(
            Array.from(sortIn('amount').children).map(
                (child) =>
                    child.getAttribute('data-slot') ??
                    child.getAttribute('data-testid') ??
                    child.tagName,
            ),
        ).toEqual(['SPAN', 'data-table-hint-gap', 'sortable-head-indicator']);
        const layer = head('amount').querySelector<HTMLElement>(
            '[data-slot="data-table-hint-layer"]',
        )!;
        expect(layer.className).toBe(
            'pointer-events-none flex items-center gap-1 px-2.5 justify-end',
        );
        const copies = Array.from(layer.children).filter(
            (child) => child.getAttribute('aria-hidden') === 'true',
        ) as HTMLElement[];
        const [label, mark] = copies;
        expect(copies.map((copy) => copy.textContent)).toEqual(['Amount', '↕']);
        expect(layer.children[0]).toBe(label);
        expect(layer.lastElementChild).toBe(mark);
        for (const copy of copies) expect(copy.className).toContain('invisible');
        expect(mark!.className).toBe('invisible text-[8px] leading-none');
        expect(hintIn('amount')!.parentElement).toBe(layer);
        expect(hintIn('amount')!.className).toContain('pointer-events-auto');
        // A start-aligned column runs from the start.
        expect(
            head('note').querySelector('[data-slot="data-table-hint-layer"]')!.className,
        ).toContain('justify-start');
        // A menu head copies its chosen sort too, in its own classes.
        const menuLayer = head('hours').querySelector('[data-slot="data-table-hint-layer"]')!;
        const choice = menuLayer.children[1] as HTMLElement;
        expect(choice.textContent).toBe('· Hours');
        expect(choice.className).toBe('invisible font-semibold normal-case');
        expect(
            sortIn('hours').querySelector('[data-testid="sortable-head-choice"]')!.className,
        ).toBe('font-semibold normal-case');
        expect((menuLayer.lastElementChild as HTMLElement).textContent).toBe('▲');
    });

    // Fails if: the glyph's ring is not the inset one (3-3 A), or it loses the hover look while
    // its tooltip is held open (5-1 A).
    it('draws the inset ring, and the hover look while held open', async () => {
        mountHinted();
        const button = hintIn('amount')!;
        expect(button.className).toContain('focus-visible:ring-inset');
        expect(button.className).toContain('focus-visible:ring-2');
        expect(button.className).not.toContain('ring-offset');
        expect(button.className).toContain('size-6');
        await press(button);
        expect(button.getAttribute('data-state')).toMatch(/^(delayed|instant)-open$/);
        expect(button.className).toContain(
            `data-[state=${button.getAttribute('data-state')}]:bg-muted/50`,
        );
    });

    // Fails if: a press or a tap does not open the hint, or a second press does not close it, or
    // the live region does not say it (5-1 A).
    it('opens on a press, says it, and closes on the next press', async () => {
        mountHinted();
        await press(hintIn('parts')!);
        expect(tip()?.textContent).toContain('Parts at cost, before VAT');
        expect(status()?.getAttribute('aria-live')).toBe('polite');
        expect(status()?.textContent).toBe('Parts at cost, before VAT');
        await press(hintIn('parts')!);
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
        // A tap: a touch pointer, then the click the browser fires.
        hintIn('parts')!.dispatchEvent(
            new PointerEvent('pointerdown', {
                bubbles: true,
                button: 0,
                pointerType: 'touch',
            } as never),
        );
        document.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
        hintIn('parts')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await vi.advanceTimersByTimeAsync(0);
        await flushPromises();
        expect(tip()).not.toBeNull();
        document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(tip()).toBeNull();
    });

    // Fails if: a hint a press opened stays open once focus leaves the glyph (5-1 A).
    it('closes a hint a press opened when focus leaves the glyph', async () => {
        mountHinted();
        // A browser focuses the button as the press goes down; jsdom does not, so the focus is
        // given after the press opened the hint.
        await press(hintIn('parts')!);
        hintIn('parts')!.focus();
        await flushPromises();
        expect(tip()?.textContent).toContain('Parts at cost, before VAT');
        expect(status()?.textContent).toBe('Parts at cost, before VAT');
        sortIn('amount').focus();
        await vi.advanceTimersByTimeAsync(0);
        await flushPromises();
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    // Fails if: a header's or a cell's name takes the hint, open or shut (2-1 A: the head's name
    // is repeated on every cell, and the hint must not be).
    it("keeps the hint out of every header's and every cell's name, open or shut", async () => {
        mountHinted();
        const hints = hinted.map((column) => column.hint).filter(Boolean) as string[];
        const names = () =>
            Array.from(document.querySelectorAll<HTMLElement>('table th, table td')).map(nameOf);
        const clean = () => {
            for (const name of names()) for (const hint of hints) expect(name).not.toContain(hint);
            expect(document.querySelector('table [aria-live]')).toBeNull();
        };
        clean();
        await press(hintIn('parts')!);
        expect(status()?.textContent).toBe('Parts at cost, before VAT');
        expect(status()?.closest('table')).toBeNull();
        clean();
        hintIn('amount')!.focus();
        await vi.advanceTimersByTimeAsync(600);
        await flushPromises();
        clean();
    });

    // Fails if: an empty hint draws a button, an empty tooltip or an empty card line.
    it('treats an empty hint as no hint, in the head and on a card', async () => {
        vi.useRealTimers();
        const columns = hinted.map((column) =>
            column.key === 'parts' ? { ...column, hint: '' } : column,
        );
        mountHinted({ columns });
        expect(hintIn('parts')).toBeNull();
        expect(head('parts').textContent).toBe('Parts');
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        document.body.innerHTML = '';
        phone();
        mountHinted({ columns, cardsBelow: 'md', cardTitleColumn: 'mechanic' });
        await flushPromises();
        const parts = Array.from(
            document.querySelectorAll<HTMLElement>('[data-slot="data-table-card-fields"] dt'),
        ).find((term) => term.textContent?.startsWith('Parts'))!;
        expect(parts.children).toHaveLength(0);
        expect(parts.textContent).toBe('Parts');
    });

    // Fails if: a press on a menu head's glyph opens the sort menu.
    it("does not open the sort menu on a press on a menu head's glyph", async () => {
        mountHinted();
        await press(hintIn('hours')!);
        expect(document.querySelector('[data-testid="sortable-head-menu"]')).toBeNull();
        expect(tip()?.textContent).toContain('Hours booked on a job, in quarter hours');
    });

    // Fails if: the column menu draws the hint (3-4 A).
    it('keeps the column menu to the label', async () => {
        vi.useRealTimers();
        mountHinted({ columnMenu: true });
        document.querySelector<HTMLElement>('[data-testid="column-menu-trigger"]')!.click();
        await flushPromises();
        const panel = document.querySelector<HTMLElement>('[data-testid="column-menu-panel"]')!;
        expect(panel.textContent).toContain('Amount');
        expect(
            document.querySelector('[data-testid="column-menu-panel"]')!.textContent,
        ).not.toContain(AMOUNT_HINT);
    });

    // Fails if: a card does not say the hint as a muted second line of the field's term (4-1 A).
    it("says the hint on a card as a second line of the field's term", async () => {
        vi.useRealTimers();
        phone();
        mountHinted({ cardsBelow: 'md', cardTitleColumn: 'mechanic' });
        await flushPromises();
        const terms = Array.from(
            document.querySelectorAll<HTMLElement>('[data-slot="data-table-card-fields"] dt'),
        );
        const amount = terms.find((term) => term.textContent?.startsWith('Amount'))!;
        const line = amount.querySelector<HTMLElement>('[data-slot="data-table-card-hint"]')!;
        expect(line.tagName).toBe('SPAN');
        expect(line.textContent).toBe(AMOUNT_HINT);
        expect(line.className).toBe(
            'text-muted-foreground mt-px block text-[11.5px] leading-[1.35] font-normal',
        );
        expect(amount.textContent).toBe(`Amount${AMOUNT_HINT}`);
        const bench = terms.find((term) => term.textContent === 'Bench')!;
        expect(bench.children).toHaveLength(0);
        expect(document.querySelector('[data-slot="data-table-hint"]')).toBeNull();
    });

    // Fails if: a hinted head reads the document while rendering, or hydrates with a mismatch.
    it('renders on a server and hydrates without a warning', async () => {
        vi.useRealTimers();
        const render = () =>
            h(DataTable as never, tableProps({ columns: hinted }) as never, {
                ...cells,
                'cell:note': () => '',
            });
        // The server half runs with the DOM's globals hidden, as `examples/hydrate.test.ts` does,
        // so that a read of the document while rendering throws rather than passing.
        for (const name of ['document', 'window', 'navigator', 'HTMLElement', 'matchMedia']) {
            vi.stubGlobal(name, undefined);
        }
        let html: string;
        try {
            html = await renderToString(createSSRApp(render));
        } finally {
            vi.unstubAllGlobals();
        }
        expect(html).toContain('data-slot="data-table-hint"');
        expect(html).toContain('aria-label="About Amount"');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.appendChild(host);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const app = createSSRApp(render);
        app.mount(host);
        await flushPromises();
        expect(warn.mock.calls.flat().join(' ')).not.toMatch(/hydrat|mismatch/i);
        expect(error).not.toHaveBeenCalled();
        app.unmount();
        warn.mockRestore();
        error.mockRestore();
    });
});
