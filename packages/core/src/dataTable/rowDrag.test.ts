import { describe, expect, it } from 'vitest';
import { defaultDragItems, dragKeys, isRowDraggable } from './rowDrag';

interface Job {
    id: number;
    done: boolean;
}

describe('isRowDraggable', () => {
    it('reads one answer for the table', () => {
        expect(isRowDraggable(true, { id: 1, done: false })).toBe(true);
        expect(isRowDraggable(false, { id: 1, done: false })).toBe(false);
        expect(isRowDraggable(undefined, { id: 1, done: false })).toBe(false);
    });

    it('asks a predicate about each row', () => {
        const open = (job: Job): boolean => !job.done;
        expect(isRowDraggable(open, { id: 1042, done: false })).toBe(true);
        expect(isRowDraggable(open, { id: 1043, done: true })).toBe(false);
    });
});

describe('dragKeys', () => {
    it('carries the whole selection, in its order, from a chosen row', () => {
        expect(dragKeys(1043, [1044, 1043, 1042])).toEqual([1044, 1043, 1042]);
    });

    it('carries keys of the selection that are on no page', () => {
        // 'archived-7' is chosen on a page the table no longer shows: it travels all the same.
        expect(dragKeys('1042', ['archived-7', '1042'])).toEqual(['archived-7', '1042']);
    });

    it('carries the row alone when it is not chosen', () => {
        expect(dragKeys(1045, [1042, 1043])).toEqual([1045]);
        expect(dragKeys(1045, [])).toEqual([1045]);
    });

    it('carries the row alone with no selection', () => {
        expect(dragKeys(1045, undefined)).toEqual([1045]);
    });

    it('hands back a new array, never the selection itself', () => {
        const selected = [1042, 1043];
        const keys = dragKeys(1042, selected);
        expect(keys).not.toBe(selected);
        keys.push(9);
        expect(selected).toEqual([1042, 1043]);
    });
});

describe('defaultDragItems', () => {
    it('writes each key as a row item, labelled by its key', () => {
        expect(defaultDragItems([1042, 'job-1043'])).toEqual([
            { id: '1042', kind: 'row', label: '1042' },
            { id: 'job-1043', kind: 'row', label: 'job-1043' },
        ]);
    });
});
