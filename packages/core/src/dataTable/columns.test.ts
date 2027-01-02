import { describe, expect, it } from 'vitest';
import { columnsHoldingWidth, defaultVisibleKeys, orderedColumns } from './columns';
import type { DataTableColumn } from './types';

describe('defaultVisibleKeys', () => {
    it('keeps columns unless they are explicitly hidden by default, in definition order', () => {
        const columns: DataTableColumn[] = [
            { key: 'a', label: 'A' },
            { key: 'b', label: 'B', defaultVisible: false },
            { key: 'c', label: 'C', defaultVisible: true },
        ];

        expect(defaultVisibleKeys(columns)).toEqual(['a', 'c']);
    });

    it('keeps an alwaysVisible column even when it is flagged defaultVisible:false', () => {
        const columns: DataTableColumn[] = [
            { key: 'a', label: 'A' },
            { key: 'pinned', label: 'Fix', alwaysVisible: true, defaultVisible: false },
            { key: 'b', label: 'B', defaultVisible: false },
        ];

        expect(defaultVisibleKeys(columns)).toEqual(['a', 'pinned']);
    });

    it('returns an empty list for no columns', () => {
        expect(defaultVisibleKeys([])).toEqual([]);
    });
});

describe('orderedColumns', () => {
    const cols: DataTableColumn[] = [
        { key: 'job', label: 'Job', alwaysVisible: true },
        { key: 'customer', label: 'Customer' },
        { key: 'bike', label: 'Bike' },
        { key: 'due', label: 'Due' },
    ];
    const keys = (columns: DataTableColumn[]) => columns.map((c) => c.key);

    // Fails if: the order of the keys is not the order drawn, or an unnamed pinned column moves.
    it('draws the named columns in the order of the keys, an unnamed always-visible one first', () => {
        expect(keys(orderedColumns(cols, ['due', 'customer'], 'visibleKeys'))).toEqual([
            'job',
            'due',
            'customer',
        ]);
    });

    // Fails if: an always-visible column named in the keys is drawn twice or out of place.
    it('draws a named always-visible column where the keys name it', () => {
        expect(keys(orderedColumns(cols, ['due', 'job'], 'visibleKeys'))).toEqual(['due', 'job']);
    });

    // Fails if: an unknown key or a repeat draws anything.
    it('skips a key naming no column and counts a repeat once', () => {
        expect(keys(orderedColumns(cols, ['due', 'ghost', 'due'], 'visibleKeys'))).toEqual([
            'job',
            'due',
        ]);
    });

    // Fails if: the default order stops being the definition order.
    it('keeps the definition order by default', () => {
        expect(keys(orderedColumns(cols, ['due', 'customer'], 'columns'))).toEqual([
            'job',
            'customer',
            'due',
        ]);
    });
});

describe('columnsHoldingWidth', () => {
    const column = (key: string, more: Partial<DataTableColumn> = {}): DataTableColumn => ({
        key,
        label: key,
        ...more,
    });
    const note = column('note', { truncate: true });

    // Fails if: a width is lost beside a column that takes all, or is held where nothing takes it.
    it('holds lengths beside a truncate column with no width, and nothing without one', () => {
        const due = column('due', { width: '9rem' });
        const stage = column('stage', { width: 'calc(4rem + 2px)' });
        expect([...columnsHoldingWidth([due, note, stage, column('bike')])]).toEqual([
            'due',
            'stage',
        ]);
        expect(columnsHoldingWidth([due, stage]).size).toBe(0);
        expect(columnsHoldingWidth([due, { ...note, width: '20rem' }]).size).toBe(0);
    });

    it("leaves shares, keywords and the caller's own least width alone", () => {
        const left = [
            column('a', { width: '40%' }),
            column('b', { width: 'calc(100% - 4rem)' }),
            column('c', { width: 'auto' }),
            column('d', { width: '9rem', minWidth: '4rem' }),
            column('e', { width: '9rem', headClass: 'min-w-24' }),
        ];
        expect(columnsHoldingWidth([note, ...left]).size).toBe(0);
    });
});
