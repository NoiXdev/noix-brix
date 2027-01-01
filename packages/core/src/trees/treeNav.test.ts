import { describe, expect, it } from 'vitest';
import {
    TREE_NAV_DRAG_OPEN_MS,
    TREE_NAV_TYPEAHEAD_MS,
    treeNavAncestors,
    treeNavCounts,
    treeNavEntry,
    treeNavKey,
    treeNavRefocus,
    treeNavTypeAhead,
    treeNavVisible,
    type TreeNavNode,
} from './treeNav';

// The front desk's folders, as the approved page draws them.
const FRONT_DESK: TreeNavNode[] = [
    { key: 'inbox', label: 'Inbox', count: 12, strong: true },
    { key: 'drafts', label: 'Drafts', count: 2 },
    { key: 'sent', label: 'Sent' },
    { key: 'archive', label: 'Archive', count: 3 },
    { key: '2025', parentKey: 'archive', label: '2025', count: 1 },
    { key: 'suppliers', label: 'Suppliers' },
    { key: 'tyres', parentKey: 'suppliers', label: 'Tyres', count: 4 },
    { key: 'brakes', parentKey: 'suppliers', label: 'Brakes and cables' },
    { key: 'frames', parentKey: 'suppliers', label: 'Frame builders' },
    { key: 'lugs', parentKey: 'frames', label: 'Lugs' },
    { key: 'customers', label: 'Customers' },
    { key: 'warranty', parentKey: 'customers', label: 'Warranty' },
    { key: 'w2026', parentKey: 'warranty', label: '2026', count: 1, countTone: 'danger' },
    { key: 'bench', label: 'Bench notes' },
    { key: 'wheels', parentKey: 'bench', label: 'Wheel builds', count: 5 },
];

const keys = (open: Iterable<string>) => treeNavVisible(FRONT_DESK, open).map((row) => row.row.key);

describe('the tree navigation constants', () => {
    it('keeps a prefix for half a second and opens a folder after 700 ms', () => {
        expect(TREE_NAV_TYPEAHEAD_MS).toBe(500);
        expect(TREE_NAV_DRAG_OPEN_MS).toBe(700);
    });
});

describe('treeNavVisible', () => {
    it('draws the top rows and the children of open rows only, with levels from 1', () => {
        expect(keys([])).toEqual([
            'inbox',
            'drafts',
            'sent',
            'archive',
            'suppliers',
            'customers',
            'bench',
        ]);
        const rows = treeNavVisible(FRONT_DESK, ['suppliers', 'frames']);
        expect(rows.map((row) => row.row.key)).toEqual([
            'inbox',
            'drafts',
            'sent',
            'archive',
            'suppliers',
            'tyres',
            'brakes',
            'frames',
            'lugs',
            'customers',
            'bench',
        ]);
        const lugs = rows.find((row) => row.row.key === 'lugs')!;
        expect(lugs.level).toBe(3);
        expect(lugs.parent).toBe('frames');
        const suppliers = rows.find((row) => row.row.key === 'suppliers')!;
        expect([
            suppliers.hasChildren,
            suppliers.open,
            suppliers.setSize,
            suppliers.position,
        ]).toEqual([true, true, 7, 5]);
    });

    it('draws a row whose parent names no row at the top, and breaks a cycle', () => {
        const rows = treeNavVisible(
            [
                { key: 'a', parentKey: 'b', label: 'A' },
                { key: 'b', parentKey: 'a', label: 'B' },
                { key: 'c', parentKey: 'gone', label: 'C' },
            ],
            ['a', 'b'],
        );
        expect(rows.map((row) => [row.row.key, row.level])).toEqual([
            ['a', 1],
            ['b', 2],
            ['c', 1],
        ]);
    });
});

describe('treeNavAncestors', () => {
    it('returns the chain above a row, the top first', () => {
        expect(treeNavAncestors(FRONT_DESK, 'w2026')).toEqual(['customers', 'warranty']);
        expect(treeNavAncestors(FRONT_DESK, 'lugs')).toEqual(['suppliers', 'frames']);
    });

    it('returns nothing for a top row or a key no row has', () => {
        expect(treeNavAncestors(FRONT_DESK, 'inbox')).toEqual([]);
        expect(treeNavAncestors(FRONT_DESK, 'nowhere')).toEqual([]);
    });
});

describe('treeNavCounts', () => {
    it('draws its own count on an open or childless row', () => {
        const counts = treeNavCounts(FRONT_DESK, ['archive'], true);
        expect(counts.get('inbox')).toEqual({ count: 12, tone: 'neutral', summed: false });
        expect(counts.get('archive')).toEqual({ count: 3, tone: 'neutral', summed: false });
        expect(counts.has('sent')).toBe(false);
    });

    it('sums every row a shut folder hides, at any depth, open or shut below it', () => {
        const counts = treeNavCounts(FRONT_DESK, ['frames'], true);
        expect(counts.get('bench')).toEqual({ count: 5, tone: 'neutral', summed: true });
        expect(counts.get('archive')).toEqual({ count: 4, tone: 'neutral', summed: true });
        expect(counts.get('suppliers')).toEqual({ count: 4, tone: 'neutral', summed: true });
        expect(counts.get('customers')).toEqual({ count: 1, tone: 'danger', summed: true });
    });

    it('marks a sum with no hidden count as the row’s own', () => {
        const rows: TreeNavNode[] = [
            { key: 'junk', label: 'Junk', count: 7 },
            { key: 'old', parentKey: 'junk', label: 'Old', count: 0 },
        ];
        expect(treeNavCounts(rows, [], true).get('junk')).toEqual({
            count: 7,
            tone: 'neutral',
            summed: false,
        });
    });

    it('draws own counts only without sumShut, and skips counts that draw nothing', () => {
        const counts = treeNavCounts(FRONT_DESK, [], false);
        expect(counts.has('bench')).toBe(false);
        expect(counts.get('archive')).toEqual({ count: 3, tone: 'neutral', summed: false });
        const odd = treeNavCounts(
            [
                { key: 'a', label: 'A', count: Number.NaN },
                { key: 'b', label: 'B', count: -2 },
            ],
            [],
            true,
        );
        expect(odd.size).toBe(0);
    });

    it('keeps the danger tone of the row’s own count in a sum', () => {
        const rows: TreeNavNode[] = [
            { key: 'p', label: 'P', count: 1, countTone: 'danger' },
            { key: 'q', parentKey: 'p', label: 'Q', count: 2 },
        ];
        expect(treeNavCounts(rows, [], true).get('p')).toEqual({
            count: 3,
            tone: 'danger',
            summed: true,
        });
    });
});

describe('treeNavEntry', () => {
    const visible = treeNavVisible(FRONT_DESK, ['suppliers']);
    it('enters on the current row, else the last focused row, else the first', () => {
        expect(treeNavEntry(visible, 'tyres', 'sent')).toBe('tyres');
        expect(treeNavEntry(visible, 'lugs', 'sent')).toBe('sent');
        expect(treeNavEntry(visible, undefined, 'lugs')).toBe('inbox');
        expect(treeNavEntry([], 'inbox', 'sent')).toBeUndefined();
    });
});

describe('treeNavRefocus', () => {
    const before = treeNavVisible(FRONT_DESK, ['suppliers', 'customers']);
    const without = (...gone: string[]) => FRONT_DESK.filter((row) => !gone.includes(row.key));
    const now = (rows: TreeNavNode[], open: string[]) =>
        new Set(treeNavVisible(rows, open).map((row) => row.row.key));

    it('keeps a row that is still drawn', () => {
        const drawn = now(FRONT_DESK, ['suppliers', 'customers']);
        expect(treeNavRefocus(before, FRONT_DESK, drawn, 'brakes')).toBe('brakes');
    });

    it('hands a row a folder hides to its nearest drawn folder', () => {
        expect(treeNavRefocus(before, FRONT_DESK, now(FRONT_DESK, []), 'brakes')).toBe('suppliers');
        const deep = treeNavVisible(FRONT_DESK, ['customers', 'warranty']);
        expect(treeNavRefocus(deep, FRONT_DESK, now(FRONT_DESK, ['customers']), 'w2026')).toBe(
            'warranty',
        );
    });

    it('moves from a removed row to its next sibling, else the one before, else its parent', () => {
        const open = ['suppliers', 'customers'];
        expect(
            treeNavRefocus(before, without('brakes'), now(without('brakes'), open), 'brakes'),
        ).toBe('frames');
        const lastGone = without('frames', 'lugs');
        expect(treeNavRefocus(before, lastGone, now(lastGone, open), 'frames')).toBe('brakes');
        const onlyGone = without('warranty', 'w2026');
        expect(treeNavRefocus(before, onlyGone, now(onlyGone, open), 'warranty')).toBe('customers');
        const topGone = without('bench', 'wheels');
        expect(treeNavRefocus(before, topGone, now(topGone, open), 'bench')).toBe('customers');
    });

    it('skips siblings that left with it, and falls back to the first row', () => {
        const open = ['suppliers', 'customers'];
        const two = without('tyres', 'brakes');
        expect(treeNavRefocus(before, two, now(two, open), 'tyres')).toBe('frames');
        const one = [{ key: 'only', label: 'Only' }];
        expect(treeNavRefocus(before, one, now(one, []), 'bench')).toBe('only');
        expect(treeNavRefocus(before, [], new Set(), 'bench')).toBeUndefined();
    });
});

describe('treeNavKey', () => {
    const visible = treeNavVisible(FRONT_DESK, ['suppliers']);
    it('moves down and up through the visible rows and clamps at the ends', () => {
        expect(treeNavKey('ArrowDown', visible, 'suppliers')).toEqual({
            kind: 'focus',
            key: 'tyres',
        });
        expect(treeNavKey('ArrowUp', visible, 'tyres')).toEqual({
            kind: 'focus',
            key: 'suppliers',
        });
        expect(treeNavKey('ArrowUp', visible, 'inbox')).toBeNull();
        expect(treeNavKey('ArrowDown', visible, 'bench')).toBeNull();
    });

    it('goes to the first and the last visible row on Home and End', () => {
        expect(treeNavKey('Home', visible, 'frames')).toEqual({ kind: 'focus', key: 'inbox' });
        expect(treeNavKey('End', visible, 'frames')).toEqual({ kind: 'focus', key: 'bench' });
    });

    it('opens, enters, shuts and climbs on the arrows across, and does nothing at the ends', () => {
        expect(treeNavKey('ArrowRight', visible, 'customers')).toEqual({
            kind: 'open',
            key: 'customers',
        });
        expect(treeNavKey('ArrowRight', visible, 'suppliers')).toEqual({
            kind: 'focus',
            key: 'tyres',
        });
        expect(treeNavKey('ArrowRight', visible, 'tyres')).toBeNull();
        expect(treeNavKey('ArrowLeft', visible, 'suppliers')).toEqual({
            kind: 'close',
            key: 'suppliers',
        });
        expect(treeNavKey('ArrowLeft', visible, 'tyres')).toEqual({
            kind: 'focus',
            key: 'suppliers',
        });
        expect(treeNavKey('ArrowLeft', visible, 'customers')).toBeNull();
    });

    it('follows the reading direction on the arrows across', () => {
        expect(treeNavKey('ArrowLeft', visible, 'customers', 'rtl')).toEqual({
            kind: 'open',
            key: 'customers',
        });
        expect(treeNavKey('ArrowRight', visible, 'tyres', 'rtl')).toEqual({
            kind: 'focus',
            key: 'suppliers',
        });
    });

    it('opens every shut sibling that has children on *', () => {
        expect(treeNavKey('*', visible, 'inbox')).toEqual({
            kind: 'open-all',
            keys: ['archive', 'customers', 'bench'],
        });
        expect(treeNavKey('*', visible, 'tyres')).toEqual({ kind: 'open-all', keys: ['frames'] });
        const all = treeNavVisible(FRONT_DESK, ['archive', 'suppliers', 'customers', 'bench']);
        expect(treeNavKey('*', all, 'inbox')).toBeNull();
    });

    it('answers nothing for any other key or a key no row has', () => {
        expect(treeNavKey('Enter', visible, 'inbox')).toBeNull();
        expect(treeNavKey('a', visible, 'inbox')).toBeNull();
        expect(treeNavKey('ArrowDown', visible, 'nowhere')).toBeNull();
    });
});

describe('treeNavTypeAhead', () => {
    const labels = ['Inbox', 'Drafts', 'Sent', 'Suppliers', 'Bench notes', 'Spokes'];
    it('finds the next row that starts with one character, after the row it starts from', () => {
        expect(treeNavTypeAhead(labels, 2, 's')).toBe(3);
        expect(treeNavTypeAhead(labels, 3, 'S')).toBe(5);
    });

    it('wraps once round the list, and answers -1 when nothing matches', () => {
        expect(treeNavTypeAhead(labels, 5, 's')).toBe(2);
        expect(treeNavTypeAhead(labels, 0, 'i')).toBe(0);
        expect(treeNavTypeAhead(labels, 0, 'x')).toBe(-1);
    });

    it('searches a longer prefix from the row it starts from', () => {
        expect(treeNavTypeAhead(labels, 3, 'su')).toBe(3);
        expect(treeNavTypeAhead(labels, 2, 'sp')).toBe(5);
        expect(treeNavTypeAhead(labels, -1, 'bench n')).toBe(4);
    });
});
