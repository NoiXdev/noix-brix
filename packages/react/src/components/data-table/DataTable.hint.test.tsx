import type { DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createHash } from 'node:crypto';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { UiLabelsProvider } from '../../labels';
import { resetSkipWindow } from '../tooltip/skipWindow';
import { DataTable, type DataTableProps } from './DataTable';

// A column's `hint` (issue #267's approved page): an info button in its head, sortable or not,
// whose tooltip says the hint on hover, keyboard focus and a press, and a muted second line under
// the field's label on a card. The Vue package's `DataTable.hint.test.ts` holds the same cases by
// name.

installDomShims();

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
    cleanup();
    resetSkipWindow();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.replaceChildren();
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

const cells: DataTableProps<Month>['cells'] = {
    mechanic: ({ row }) => row.mechanic,
    bench: ({ row }) => row.bench,
    hours: ({ row }) => String(row.hours),
    parts: ({ row }) => String(row.parts),
    amount: ({ row }) => String(row.amount),
};

function Table(props: Partial<DataTableProps<Month>>) {
    return (
        <DataTable<Month>
            aria-label="Hours this month"
            columns={plainColumns}
            rows={rows}
            rowKey={(row) => row.id}
            sort={{ column: 'amount', direction: 'desc' }}
            columnMenu={false}
            cells={cells}
            {...props}
        />
    );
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
    it('draws the same markup as before the hint arrived', () => {
        const drawn: Record<string, string> = {};
        const cases: Record<string, Partial<DataTableProps<Month>>> = {
            plain: {},
            flush: { flush: true, stickySurface: 'card' },
            sorted: { sort: { column: 'hours', direction: 'asc' } },
            cards: { cardsBelow: 'md', cardTitleColumn: 'mechanic' },
        };
        for (const [name, extra] of Object.entries(cases)) {
            if (name === 'cards') phone();
            const { container, unmount } = render(<Table {...extra} />);
            if (name === 'cards')
                expect(
                    container.querySelector('[data-slot="data-table-card-fields"]'),
                ).not.toBeNull();
            drawn[name] = sha(container.innerHTML);
            drawn[`${name} server`] = sha(renderToString(<Table {...extra} />));
            unmount();
        }
        expect(drawn).toMatchInlineSnapshot(`
          {
            "cards": "0cbaad9ee517831e",
            "cards server": "f47c8e55ecb0fcec",
            "flush": "168cc746f1abf3e3",
            "flush server": "16b7996ae1650749",
            "plain": "dc2b1dc16c9bc91d",
            "plain server": "f47c8e55ecb0fcec",
            "sorted": "22be14f597360ce1",
            "sorted server": "c17c9285b0163f8b",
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

const hintedCells: DataTableProps<Month>['cells'] = { ...cells, note: () => '' };

function renderHinted(props: Partial<DataTableProps<Month>> = {}) {
    const onSortChange = vi.fn();
    const view = render(
        <Table columns={hinted} cells={hintedCells} onSortChange={onSortChange} {...props} />,
    );
    return { view, onSortChange };
}

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

const head = (key: string): HTMLElement => {
    const heads = Array.from(document.querySelectorAll<HTMLElement>('thead th'));
    return heads[hinted.findIndex((column) => column.key === key)]!;
};
const hintIn = (key: string) =>
    head(key).querySelector<HTMLElement>('[data-slot="data-table-hint"]');
const sortIn = (key: string) =>
    head(key).querySelector<HTMLElement>('[data-slot="data-table-sort"]')!;
const tip = () => document.querySelector<HTMLElement>('[data-slot="tooltip"]');
/** The document's polite live region, which a press-opened hint is said through; one per page. */
const status = () => document.querySelector<HTMLElement>('[data-brix-live="polite"]');

/** Every header's and every cell's accessible name, as the testing library computes it. */
function tableNames(): string[] {
    const names: string[] = [];
    for (const role of ['columnheader', 'cell'] as const) {
        screen.queryAllByRole(role, {
            name: (name) => {
                names.push(name);
                return true;
            },
        });
    }
    return names;
}

async function press(el: HTMLElement): Promise<void> {
    fireEvent.pointerDown(el, { button: 0 });
    fireEvent.pointerUp(document, { button: 0 });
    fireEvent.click(el, { button: 0 });
    await settle();
}

describe('DataTable, a column with hint', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    // Fails if: a hinted head draws no button, or names it otherwise than "About {label}" (1-1 A,
    // 1-2 A, 2-1 A), or a head without hint draws one.
    it('draws an info button named "About {label}" in every hinted head, sortable or not', () => {
        renderHinted();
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
        render(
            <UiLabelsProvider labels={{ tableColumnHint: 'What is {label}?' }}>
                <Table columns={hinted} cells={hintedCells} />
            </UiLabelsProvider>,
        );
        expect(hintIn('amount')!.getAttribute('aria-label')).toBe('What is Amount?');
    });

    // Fails if: the hint is not the button's description on keyboard focus (2-1 A), or the sort
    // button is described by it too (2-2 A).
    it("says the hint as the button's description, and leaves the sort button undescribed", async () => {
        renderHinted();
        act(() => hintIn('amount')!.focus());
        await settle();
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
        renderHinted();
        const stops = Array.from(head('amount').querySelectorAll<HTMLElement>('button')).filter(
            (button) => button.tabIndex >= 0,
        );
        expect(stops).toEqual([sortIn('amount'), hintIn('amount')]);
    });

    // Fails if: a press on the glyph sorts, or the rest of the cell stops sorting (3-1 A).
    it('keeps the whole cell sorting, and a press on the glyph does not sort', async () => {
        const { onSortChange } = renderHinted();
        await press(hintIn('amount')!);
        expect(onSortChange).not.toHaveBeenCalled();
        fireEvent.click(sortIn('amount'));
        expect(onSortChange).toHaveBeenCalledTimes(1);
        expect(sortIn('amount').className).toContain('w-full');
        expect(sortIn('amount').parentElement!.className).toBe('grid *:col-start-1 *:row-start-1');
    });

    // Fails if: the layer over the sort button takes the pointer, or its copies are read, or they
    // carry other classes than what they copy, which would move the glyph off the gap (3-1 A).
    it('draws the glyph over the sort button, in a gap between the label and the mark', () => {
        renderHinted({ sort: { column: 'hours', direction: 'asc' } });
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
        renderHinted();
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
        renderHinted();
        await press(hintIn('parts')!);
        expect(tip()?.textContent).toContain('Parts at cost, before VAT');
        expect(status()?.getAttribute('aria-live')).toBe('polite');
        expect(status()?.textContent).toBe('Parts at cost, before VAT');
        await press(hintIn('parts')!);
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
        // A tap: a touch pointer, then the click the browser fires.
        fireEvent.pointerDown(hintIn('parts')!, { button: 0, pointerType: 'touch' });
        fireEvent.pointerUp(document, { button: 0, pointerType: 'touch' });
        fireEvent.click(hintIn('parts')!);
        await settle();
        expect(tip()).not.toBeNull();
        fireEvent.keyDown(document, { key: 'Escape' });
        await settle();
        expect(tip()).toBeNull();
    });

    // Fails if: a hint a press opened stays open once focus leaves the glyph (5-1 A).
    it('closes a hint a press opened when focus leaves the glyph', async () => {
        renderHinted();
        // A browser focuses the button as the press goes down; jsdom does not, so the focus is
        // given after the press opened the hint.
        await press(hintIn('parts')!);
        act(() => hintIn('parts')!.focus());
        await settle();
        expect(tip()?.textContent).toContain('Parts at cost, before VAT');
        expect(status()?.textContent).toBe('Parts at cost, before VAT');
        act(() => sortIn('amount').focus());
        await settle();
        expect(tip()).toBeNull();
        expect(status()?.textContent).toBe('');
    });

    // Fails if: a header's or a cell's name takes the hint, open or shut (2-1 A: the head's name
    // is repeated on every cell, and the hint must not be).
    it("keeps the hint out of every header's and every cell's name, open or shut", async () => {
        renderHinted();
        const hints = hinted.map((column) => column.hint).filter(Boolean) as string[];
        const clean = () => {
            const names = tableNames();
            expect(names.length).toBeGreaterThan(0);
            for (const name of names) for (const hint of hints) expect(name).not.toContain(hint);
            expect(document.querySelector('table [aria-live]')).toBeNull();
        };
        clean();
        await press(hintIn('parts')!);
        expect(status()?.textContent).toBe('Parts at cost, before VAT');
        expect(status()?.closest('table')).toBeNull();
        clean();
        act(() => hintIn('amount')!.focus());
        await settle(600);
        clean();
    });

    // Fails if: an empty hint draws a button, an empty tooltip or an empty card line.
    it('treats an empty hint as no hint, in the head and on a card', () => {
        vi.useRealTimers();
        const columns = hinted.map((column) =>
            column.key === 'parts' ? { ...column, hint: '' } : column,
        );
        const { view } = renderHinted({ columns });
        expect(hintIn('parts')).toBeNull();
        expect(head('parts').textContent).toBe('Parts');
        view.unmount();
        phone();
        renderHinted({ columns, cardsBelow: 'md', cardTitleColumn: 'mechanic' });
        const parts = Array.from(
            document.querySelectorAll<HTMLElement>('[data-slot="data-table-card-fields"] dt'),
        ).find((term) => term.textContent?.startsWith('Parts'))!;
        expect(parts.children).toHaveLength(0);
        expect(parts.textContent).toBe('Parts');
    });

    // Fails if: a press on a menu head's glyph opens the sort menu.
    it("does not open the sort menu on a press on a menu head's glyph", async () => {
        renderHinted();
        await press(hintIn('hours')!);
        expect(document.querySelector('[data-testid="sortable-head-menu"]')).toBeNull();
        expect(tip()?.textContent).toContain('Hours booked on a job, in quarter hours');
    });

    // Fails if: the column menu draws the hint (3-4 A).
    it('keeps the column menu to the label', async () => {
        vi.useRealTimers();
        renderHinted({ columnMenu: true });
        fireEvent.click(
            document.querySelector<HTMLElement>('[data-testid="column-menu-trigger"]')!,
        );
        await act(async () => {});
        const panel = document.querySelector<HTMLElement>('[data-testid="column-menu-panel"]')!;
        expect(panel.textContent).toContain('Amount');
        expect(panel.textContent).not.toContain(AMOUNT_HINT);
    });

    // Fails if: a card does not say the hint as a muted second line of the field's term (4-1 A).
    it("says the hint on a card as a second line of the field's term", () => {
        vi.useRealTimers();
        phone();
        renderHinted({ cardsBelow: 'md', cardTitleColumn: 'mechanic' });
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
});
