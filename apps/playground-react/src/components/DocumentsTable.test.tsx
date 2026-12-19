import { DRAG_ITEMS_TYPE } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DocumentsTable } from './DocumentsTable';

// The Vue playground's `DocumentsTable.test.ts` holds the same cases by name.

afterEach(() => {
    cleanup();
});

function transfer() {
    const data: Record<string, string> = {};
    const out = {
        types: [] as string[],
        dropEffect: 'move',
        effectAllowed: 'all',
        files: [],
        items: [],
        setData: (type: string, value: string) => {
            data[type] = value;
            if (!out.types.includes(type)) out.types.push(type);
        },
        getData: (type: string) => data[type] ?? '',
        clearData: () => {
            for (const key of Object.keys(data)) delete data[key];
            out.types = [];
        },
        setDragImage: () => {},
    };
    return out;
}

function fire(el: Element, type: string, dataTransfer: ReturnType<typeof transfer>) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}

const row = (key: string) =>
    document.querySelector<HTMLElement>(`tr[data-testid="data-table-row"][data-row-key="${key}"]`)!;

describe('the documents table', () => {
    it('documents drag, folders do not', () => {
        render(<DocumentsTable />);
        expect(row('quote-1042').getAttribute('draggable')).toBe('true');
        expect(row('invoices').hasAttribute('draggable')).toBe(false);
    });

    it('a document dropped on a folder moves into it', async () => {
        render(<DocumentsTable />);
        const data = transfer();
        fire(row('quote-1042'), 'dragstart', data);
        expect(JSON.parse(data.getData(DRAG_ITEMS_TYPE)).items[0].label).toBe('quote-job-1042.pdf');
        fire(row('invoices'), 'dragenter', data);
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        fire(row('invoices'), 'drop', data);
        await act(async () => {});
        const cells = row('quote-1042').querySelectorAll('td');
        expect(cells[cells.length - 2]!.textContent).toContain('Invoices');
        expect(screen.getByRole('status').textContent).toBe('Moved 1 to Invoices');
    });

    it('Move to… opens the dialog for the chosen rows', () => {
        render(<DocumentsTable />);
        const move = screen.getByTestId('documents-table-move');
        expect(move.hasAttribute('disabled')).toBe(true);
        expect(move.textContent).toBe('Move to…');
        fireEvent.click(screen.getByTestId('data-table-select-front-wheel'));
        expect(move.hasAttribute('disabled')).toBe(false);
        fireEvent.click(move);
        const dialog = document.querySelector('[role="dialog"]')!;
        expect(dialog.textContent).toContain('Pick the folder.');
        expect(dialog.querySelector('#documents-table-folder')).not.toBeNull();
    });
    it('a document dropped on a crumb above the table says where it went', async () => {
        render(<DocumentsTable />);
        const data = transfer();
        fire(row('front-wheel'), 'dragstart', data);
        const crumb = [...document.querySelectorAll('[data-slot="breadcrumbs-link"]')].find(
            (link) => link.textContent === 'Mara Linden',
        )!;
        fire(crumb, 'dragenter', data);
        fire(crumb, 'drop', data);
        expect(document.querySelector('[role="status"]')!.textContent).toBe(
            'Moved 1 to Mara Linden',
        );
    });
});
