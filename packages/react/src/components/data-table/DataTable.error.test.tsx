import type { DataTableColumn } from '@noix-dev/brix-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DataTable, type DataTableProps } from './DataTable';

// What could not be loaded (`error`, `onRetry`), as the tile grid says it. The Vue package's
// `DataTable.error.test.ts` holds the same cases by name.

installDomShims();
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

type Job = { id: number; bike: string };
const columns: DataTableColumn[] = [{ key: 'bike', label: 'Bike' }];
const jobs: Job[] = [
    { id: 1, bike: 'Tourer' },
    { id: 2, bike: 'Cargo' },
];

const table = (props: Partial<DataTableProps<Job>>) => (
    <DataTable<Job>
        columns={columns}
        rows={jobs}
        rowKey={(row) => row.id}
        visibleKeys={['bike']}
        sort={null}
        columnMenu={false}
        cells={{ bike: ({ row }) => row.bike }}
        {...props}
    />
);
const show = (props: Partial<DataTableProps<Job>>) => render(table(props));

const one = (name: string) => document.querySelector<HTMLElement>(name);
const alerts = () => [...document.querySelectorAll<HTMLElement>('[role="alert"]')];
const CARDS = '(min-width: 0px)';

describe.each([
    ['the table', {}],
    ['the cards', { cardsBelow: CARDS }],
])('what could not be loaded, in %s', (_name, layout) => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', () => ({
            matches: true,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
        }));
    });

    // Fails if: a failed load reads as an empty list, or its way out is missing.
    it('takes the place of the rows without any, with a way to try again', () => {
        const retry = vi.fn();
        show({ ...layout, rows: [], error: 'The jobs did not load.', onRetry: retry });
        expect(alerts()).toHaveLength(1);
        expect(alerts()[0]!.textContent).toContain('The jobs did not load.');
        expect(one('[data-testid="data-table-empty"]')).toBeNull();
        expect(one('[role="status"]')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        expect(retry).toHaveBeenCalledTimes(1);
    });

    it('waits for a first load that is still running', () => {
        show({ ...layout, rows: [], loading: true, error: 'The jobs did not load.' });
        expect(alerts()).toHaveLength(0);
    });

    // Fails if: the rows go when only the next page failed, or the line joins the rows.
    it('is a line below the rows otherwise, with a button only where someone listens', () => {
        const retry = vi.fn();
        show({ ...layout, error: 'The rest did not load.', onRetry: retry });
        expect(document.querySelectorAll('[data-testid="data-table-row"]')).toHaveLength(2);
        const line = one('[data-slot="data-table-error"]')!;
        expect(line.closest('table, ul')).toBeNull();
        expect(alerts()[0]!.textContent).toBe('The rest did not load.Try again');
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        expect(retry).toHaveBeenCalledTimes(1);
        cleanup();
        show({ ...layout, error: 'The rest did not load.' });
        expect(alerts()[0]!.querySelector('button')).toBeNull();
    });

    it('draws nothing for no error', () => {
        show({ ...layout, error: '' });
        expect(alerts()).toHaveLength(0);
    });
});
