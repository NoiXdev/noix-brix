import { describe, expect, it } from 'vitest';
import { rowKeyAction, rowStopKey } from './rowKeys';

const row = document.createElement('tr');
const link = document.createElement('a');
row.append(link);

function press(key: string, extra: Partial<Parameters<typeof rowKeyAction>[0]> = {}) {
    return { key, target: row, currentTarget: row, ...extra };
}

describe('rowKeyAction', () => {
    it('PageDown and PageUp move by the page size, clamped', () => {
        expect(rowKeyAction(press('PageDown'), 3, 100, 18)).toEqual({ type: 'focus', index: 21 });
        expect(rowKeyAction(press('PageUp'), 3, 100, 18)).toEqual({ type: 'focus', index: 0 });
        expect(rowKeyAction(press('PageDown'), 95, 100, 18)).toEqual({ type: 'focus', index: 99 });
    });

    it('PageUp and PageDown are null without a page size', () => {
        expect(rowKeyAction(press('PageDown'), 3, 100)).toBeNull();
        expect(rowKeyAction(press('PageUp'), 3, 100)).toBeNull();
    });

    it('PageDown with a modifier is null', () => {
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
            expect(rowKeyAction(press('PageDown', { [modifier]: true }), 3, 100, 18)).toBeNull();
        }
    });

    it('asks to activate on Enter', () => {
        expect(rowKeyAction(press('Enter'), 1, 3)).toEqual({ type: 'activate' });
    });

    it('moves one row with the arrows', () => {
        expect(rowKeyAction(press('ArrowDown'), 1, 3)).toEqual({ type: 'focus', index: 2 });
        expect(rowKeyAction(press('ArrowUp'), 1, 3)).toEqual({ type: 'focus', index: 0 });
    });

    it('stays put at the ends', () => {
        expect(rowKeyAction(press('ArrowDown'), 2, 3)).toEqual({ type: 'focus', index: 2 });
        expect(rowKeyAction(press('ArrowUp'), 0, 3)).toEqual({ type: 'focus', index: 0 });
    });

    it('goes to the first and the last with Home and End', () => {
        expect(rowKeyAction(press('Home'), 2, 3)).toEqual({ type: 'focus', index: 0 });
        expect(rowKeyAction(press('End'), 0, 3)).toEqual({ type: 'focus', index: 2 });
    });

    it.each([' ', 'Tab', 'Escape', 'a', 'PageDown'])('does nothing for %j', (key) => {
        expect(rowKeyAction(press(key), 0, 3)).toBeNull();
    });

    it('does nothing for a key pressed inside a control in the row', () => {
        for (const key of ['Enter', 'ArrowDown', 'Home']) {
            expect(rowKeyAction(press(key, { target: link }), 0, 3)).toBeNull();
        }
    });

    it('does nothing with Shift held', () => {
        expect(rowKeyAction(press('Enter', { shiftKey: true }), 0, 3)).toBeNull();
        expect(rowKeyAction(press('ArrowDown', { shiftKey: true }), 0, 3)).toBeNull();
    });

    it('ignores an Enter that is an auto-repeat, and keeps repeating the arrows', () => {
        expect(rowKeyAction(press('Enter', { repeat: true }), 0, 3)).toBeNull();
        expect(rowKeyAction(press('ArrowDown', { repeat: true }), 0, 3)).toEqual({
            type: 'focus',
            index: 1,
        });
    });

    it('does nothing with Alt, Control or Meta held', () => {
        expect(rowKeyAction(press('Enter', { altKey: true }), 0, 3)).toBeNull();
        expect(rowKeyAction(press('ArrowDown', { ctrlKey: true }), 0, 3)).toBeNull();
        expect(rowKeyAction(press('Home', { metaKey: true }), 0, 3)).toBeNull();
    });

    it('does nothing when no row is drawn', () => {
        expect(rowKeyAction(press('Enter'), 0, 0)).toBeNull();
    });
});

describe('rowStopKey', () => {
    it('keeps the remembered stop while it is among the stops', () => {
        expect(rowStopKey([1, 2, 3], 2)).toBe(2);
    });

    it('falls back to the first stop when the remembered key is no longer a stop', () => {
        expect(rowStopKey([1, 3], 2)).toBe(1);
        expect(rowStopKey([1, 3], null)).toBe(1);
    });

    it('is null when there is no stop', () => {
        expect(rowStopKey([], 2)).toBeNull();
        expect(rowStopKey([], null)).toBeNull();
        expect(rowStopKey([], null, 2)).toBeNull();
    });

    // Fails if: the current row (`currentKey`, #269) is not the stop until a row has taken focus,
    // or outranks the row that held focus last, or is the stop while it is not among the stops.
    it('starts on the current row until a row has taken focus', () => {
        expect(rowStopKey([1, 2, 3], null, 3)).toBe(3);
        expect(rowStopKey([1, 2, 3], 2, 3)).toBe(2);
        expect(rowStopKey([1, 2, 3], 4, 3)).toBe(3);
        expect(rowStopKey([1, 2, 3], null, 4)).toBe(1);
        expect(rowStopKey([1, 2, 3], null, null)).toBe(1);
    });
});
