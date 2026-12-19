import type { DataTableColumn, SelectionKey } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { UiLanguageProvider } from '../../language';
import { DataTable, type DataTableProps } from './DataTable';

// The parts a long list adds beyond the windowed rows (stage 13's approved page): the selected
// count and its status line, and the cards' loading line. The Vue package's
// `DataTable.long.test.ts` holds the same cases by name.

installDomShims();

interface Part {
    id: string;
    name: string;
    shelf: string;
}

const pad = (n: number) => String(n).padStart(5, '0');
const parts = (count: number, from = 1): Part[] =>
    Array.from({ length: count }, (_, i) => ({
        id: `part-${pad(from + i)}`,
        name: `Brake pad #${pad(from + i)}`,
        shelf: `Shelf ${((from + i) % 40) + 1}`,
    }));

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'shelf', label: 'Shelf' },
];

const cells = {
    name: ({ row }: { row: Part }) => row.name,
    shelf: ({ row }: { row: Part }) => row.shelf,
};

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
});

/** A `matchMedia` that always matches, so a table with `cardsBelow` draws its cards. */
function stubCards(): void {
    vi.stubGlobal('matchMedia', (media: string) => ({
        media,
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
    }));
}

type Props = Partial<DataTableProps<Part>> & { initial?: SelectionKey[] };

/** Holds the chosen keys the table asks for, as a caller does. */
function Harness({ initial = [], ...props }: Props) {
    const [chosen, setChosen] = useState<SelectionKey[]>(initial);
    return (
        <DataTable<Part>
            aria-label="Parts"
            columns={columns}
            rows={parts(1000)}
            rowKey={(row) => row.id}
            sort={null}
            columnMenu={false}
            cells={cells}
            {...props}
            selectedKeys={chosen}
            onSelectedKeysChange={setChosen}
        />
    );
}

function mountTable(props: Props = {}, wrap: (node: ReactNode) => ReactNode = (node) => node) {
    const view = render(<>{wrap(<Harness {...props} />)}</>);
    return {
        view,
        rerender: (next: Props) => view.rerender(<>{wrap(<Harness {...props} {...next} />)}</>),
    };
}

const countLine = () => document.querySelector('[data-slot="data-table-selection-count"]');
/** The toolbar's children, by their slot or test id, the spacer and the group's own children. */
function toolbarParts(): string[] {
    return Array.from(toolbar()!.children).map((el) => {
        if (el.classList.contains('flex-1')) return 'spacer';
        const name = el.getAttribute('data-slot') ?? '';
        if (name === 'data-table-selection') {
            const inner = Array.from(el.children).map(
                (child) => child.getAttribute('data-testid') ?? child.getAttribute('data-slot'),
            );
            return `selection(${inner.join(',')})`;
        }
        return el.getAttribute('data-testid') ?? name;
    });
}
const status = () => document.querySelector('[data-slot="data-table-status"]');
const toolbar = () => document.querySelector('[data-testid="data-table-toolbar"]');
const clearButton = () =>
    document.querySelector<HTMLElement>('[data-testid="data-table-clear-selection"]');

describe('DataTable selectionCount', () => {
    it('draws nothing new without selectionCount', () => {
        mountTable({ initial: ['part-00001'] });
        expect(countLine()).toBe(null);
        expect(status()).toBe(null);
        expect(toolbar()).toBe(null);
    });

    it('draws no line and no toolbar while nothing is chosen, and the empty status line', () => {
        mountTable({ selectionCount: true });
        expect(countLine()).toBe(null);
        expect(toolbar()).toBe(null);
        expect(status()!.getAttribute('role')).toBe('status');
        expect(status()!.classList).toContain('sr-only');
        expect(status()!.textContent).toBe('');
    });

    it('prints the count of the chosen rows and the rows given, grouped', () => {
        mountTable({ selectionCount: true, initial: parts(12).map((part) => part.id) });
        expect(countLine()!.textContent).toBe('Selected: 12 of 1,000');
        for (const name of ['text-foreground', 'text-[12.5px]', 'tabular-nums']) {
            expect(countLine()!.classList).toContain(name);
        }
        expect(clearButton()!.textContent).toBe('Clear selection');
    });

    it('leads the toolbar with the count and Clear in one group, then a spacer', () => {
        mountTable({ selectionCount: true, initial: ['part-00001'] });
        expect(toolbarParts()).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'spacer',
        ]);
        expect(
            Array.from(document.querySelector('[data-slot="data-table-selection"]')!.classList),
        ).toEqual(['inline-flex', 'items-center', 'gap-2']);
        expect(toolbar()!.querySelector(':scope > .flex-1')!.getAttribute('aria-hidden')).toBe(
            'true',
        );
    });

    it('draws the column menu after the spacer', () => {
        mountTable({ selectionCount: true, initial: ['part-00001'], columnMenu: true });
        expect(toolbarParts()).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'spacer',
            'column-menu-trigger',
        ]);
    });

    it('leads the cards toolbar too, before the sort control, then the spacer and the columns', () => {
        stubCards();
        mountTable({
            selectionCount: true,
            initial: ['part-00001'],
            rows: parts(3),
            cardsBelow: 'md',
            columnMenu: true,
            columns: [{ key: 'name', label: 'Name', sortable: true }, columns[1]!],
        });
        expect(toolbarParts()).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'data-table-sort-control',
            'spacer',
            'column-menu-trigger',
        ]);
    });

    it("groups the numbers in the language provider's language", () => {
        mountTable({ selectionCount: true, initial: ['part-00001'], rows: parts(1500) }, (node) => (
            <UiLanguageProvider language="de">{node}</UiLanguageProvider>
        ));
        expect(countLine()!.textContent).toBe('Selected: 1 of 1.500');
    });

    it('leads the toolbar before the toolbar slot', () => {
        mountTable({
            selectionCount: true,
            initial: ['part-00001'],
            rows: parts(5),
            toolbar: () => <button data-testid="bulk">Move to shelf</button>,
        });
        // No spacer: the slot's own layout follows the group.
        expect(toolbarParts()).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'bulk',
        ]);
    });

    it('announces the count once the selection has rested for 500 ms', () => {
        vi.useFakeTimers();
        mountTable({ selectionCount: true });
        // The harness holds the selection: drive it through the header box and a row's box.
        act(() => {
            fireEvent.click(
                document.querySelector('[data-testid="data-table-select-part-00001"]')!,
            );
        });
        act(() => vi.advanceTimersByTime(300));
        act(() => {
            fireEvent.click(
                document.querySelector('[data-testid="data-table-select-part-00002"]')!,
            );
        });
        act(() => vi.advanceTimersByTime(499));
        expect(status()!.textContent).toBe('');
        act(() => vi.advanceTimersByTime(1));
        expect(status()!.textContent).toBe('Selected: 2 of 1,000');
        act(() => {
            fireEvent.click(clearButton()!);
        });
        act(() => vi.advanceTimersByTime(500));
        expect(status()!.textContent).toBe('');
    });

    it('Clear selection empties the selection and moves focus to the header box', () => {
        mountTable({ selectionCount: true, initial: ['part-00003'] });
        clearButton()!.focus();
        act(() => {
            fireEvent.click(clearButton()!);
        });
        expect(countLine()).toBe(null);
        expect(document.activeElement?.getAttribute('data-testid')).toBe('data-table-select-all');
    });

    it('prints the count in the cards and Clear selection focuses the select-all box', () => {
        stubCards();
        mountTable({
            selectionCount: true,
            initial: ['part-00001', 'part-00002'],
            rows: parts(3),
            cardsBelow: 'md',
        });
        expect(document.querySelector('[data-slot="data-table-cards"]')).not.toBe(null);
        expect(countLine()!.textContent).toBe('Selected: 2 of 3');
        act(() => {
            fireEvent.click(clearButton()!);
        });
        expect(document.activeElement?.closest('[data-slot="data-table-select-all"]')).not.toBe(
            null,
        );
    });

    it('Clear selection passes over a disabled header box to the first sort head', () => {
        mountTable({
            selectionCount: true,
            initial: ['part-00001'],
            selectable: () => false,
            columns: [{ key: 'name', label: 'Name', sortable: true }, columns[1]!],
        });
        act(() => {
            fireEvent.click(clearButton()!);
        });
        expect(document.activeElement?.getAttribute('data-testid')).toBe('sortable-head-button');
    });

    it('Clear selection focuses the table box when nothing before it can take focus', () => {
        mountTable({ selectionCount: true, initial: ['part-00001'], selectable: () => false });
        act(() => {
            fireEvent.click(clearButton()!);
        });
        const frame = document.querySelector('[data-slot="table-container"]')!;
        expect(document.activeElement).toBe(frame);
        expect(frame.getAttribute('tabindex')).toBe('-1');
    });
    it('renders on the server with the status line empty', () => {
        const html = renderToString(
            <DataTable<Part>
                aria-label="Parts"
                columns={columns}
                rows={parts(3)}
                rowKey={(row) => row.id}
                sort={null}
                columnMenu={false}
                cells={cells}
                selectedKeys={[]}
                selectionCount
            />,
        );
        expect(html).toContain('data-slot="data-table-status"');
        expect(html).not.toContain('data-table-selection-count');
    });
});

describe('DataTable cards loading more', () => {
    const more = () => document.querySelector<HTMLElement>('[data-slot="data-table-cards-more"]');

    it('draws the line after the list and before the footer while loadingMore', () => {
        stubCards();
        const { rerender } = mountTable({
            rows: parts(3),
            cardsBelow: 'md',
            loadingMore: true,
            footer: '3 parts',
        });
        const line = more()!;
        expect(line.getAttribute('role')).toBe('status');
        expect(line.textContent).toBe('Loading data…');
        for (const name of ['text-muted-foreground', 'justify-center', 'py-4']) {
            expect(line.classList).toContain(name);
        }
        expect(line.classList).not.toContain('px-4');
        expect(line.querySelector('span')!.getAttribute('aria-hidden')).toBe('true');
        expect(line.querySelector('span')!.classList).toContain('animate-spin');
        expect(line.previousElementSibling?.getAttribute('data-slot')).toBe('data-table-cards');
        expect(line.nextElementSibling?.getAttribute('data-slot')).toBe('data-table-footer');
        expect(
            document.querySelector('[data-slot="data-table-cards"]')!.hasAttribute('aria-busy'),
        ).toBe(false);
        rerender({ loadingText: 'Fetching parts', flush: true });
        expect(more()!.textContent).toBe('Fetching parts');
        expect(more()!.classList).toContain('px-4');
        rerender({ loadingMore: false });
        expect(more()).toBe(null);
    });

    it('draws no line without rows or in the table', () => {
        stubCards();
        const empty = mountTable({ rows: [], cardsBelow: 'md', loadingMore: true });
        expect(more()).toBe(null);
        empty.view.unmount();
        vi.unstubAllGlobals();
        mountTable({ rows: parts(3), loadingMore: true });
        expect(more()).toBe(null);
    });
});
