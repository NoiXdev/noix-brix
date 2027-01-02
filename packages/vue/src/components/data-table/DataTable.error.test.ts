import type { DataTableColumn } from '@noix-dev/brix-core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DataTable from './DataTable.vue';

// What could not be loaded (`error`, `retry`), as the tile grid says it. The React package's
// `DataTable.error.test.tsx` holds the same cases by name.

type Job = { id: number; bike: string };
const columns: DataTableColumn[] = [{ key: 'bike', label: 'Bike' }];
const jobs: Job[] = [
    { id: 1, bike: 'Tourer' },
    { id: 2, bike: 'Cargo' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

function show(props: Record<string, unknown>) {
    const wrapper = mount(DataTable, {
        attachTo: document.body,
        props: {
            columns,
            rows: jobs,
            rowKey: (row: unknown) => (row as Job).id,
            visibleKeys: ['bike'],
            sort: null,
            columnMenu: false,
            ...props,
        } as never,
        slots: { 'cell:bike': ({ row }: { row: Job }) => row.bike } as never,
    });
    mounted.push(wrapper);
    return wrapper;
}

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
        alerts()[0]!.querySelector('button')!.click();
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
        alerts()[0]!.querySelector('button')!.click();
        expect(retry).toHaveBeenCalledTimes(1);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        show({ ...layout, error: 'The rest did not load.' });
        expect(alerts()[0]!.querySelector('button')).toBeNull();
    });

    it('draws nothing for no error', () => {
        show({ ...layout, error: '' });
        expect(alerts()).toHaveLength(0);
    });
});
