import { describe, expect, it } from 'vitest';
import { defaultVisibleKeys } from './columns';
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
