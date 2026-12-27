import { describe, expect, it, vi } from 'vitest';
import { CHART_SERIES_COLOURS, chartMarkKey, foldOther, onNextKeydown } from './chartMarks';

const value = (n: number) => n;

describe('foldOther', () => {
    it('keeps every part that fits in the five colours', () => {
        expect(foldOther([5, 4, 3, 2, 1], 6, value)).toEqual({ kept: [5, 4, 3, 2, 1], folded: [] });
        expect(foldOther([], 6, value)).toEqual({ kept: [], folded: [] });
    });

    it('folds a sixth part at the default, so Other is never a sixth colour', () => {
        expect(foldOther([42, 28, 23, 17, 11, 9], 6, value)).toEqual({
            kept: [42, 28, 23, 17, 11],
            folded: [9],
        });
    });

    it('keeps the largest in the caller order, a tie to the earlier part', () => {
        expect(foldOther([1, 9, 2, 8, 3, 7, 4], 4, value)).toEqual({
            kept: [9, 8, 7],
            folded: [1, 2, 3, 4],
        });
        const parts = [
            { id: 'a', v: 2 },
            { id: 'b', v: 2 },
            { id: 'c', v: 2 },
        ];
        expect(foldOther(parts, 2, (part) => part.v)).toEqual({
            kept: [parts[0]],
            folded: [parts[1], parts[2]],
        });
    });

    it('never draws more than five colours and never fewer than one', () => {
        const eight = [8, 7, 6, 5, 4, 3, 2, 1];
        expect(foldOther(eight, 12, value).kept).toHaveLength(CHART_SERIES_COLOURS);
        expect(foldOther(eight, 1, value)).toEqual({ kept: [8], folded: [7, 6, 5, 4, 3, 2, 1] });
        expect(foldOther(eight, Number.NaN, value).kept).toHaveLength(5);
        expect(foldOther([3, 2, 1], 2.9, value)).toEqual({ kept: [3], folded: [2, 1] });
    });
});

describe('chartMarkKey', () => {
    it('moves to the next and the one before, clamping at the ends', () => {
        expect(chartMarkKey({ key: 'ArrowRight' }, 1, 4)).toEqual({ kind: 'move', index: 2 });
        expect(chartMarkKey({ key: 'ArrowDown' }, 3, 4)).toEqual({ kind: 'move', index: 3 });
        expect(chartMarkKey({ key: 'ArrowLeft' }, 1, 4)).toEqual({ kind: 'move', index: 0 });
        expect(chartMarkKey({ key: 'ArrowUp' }, 0, 4)).toEqual({ kind: 'move', index: 0 });
    });

    it('arrives from no mark at the first or the last', () => {
        expect(chartMarkKey({ key: 'ArrowRight' }, -1, 4)).toEqual({ kind: 'move', index: 0 });
        expect(chartMarkKey({ key: 'ArrowDown' }, -1, 4)).toEqual({ kind: 'move', index: 0 });
        expect(chartMarkKey({ key: 'ArrowLeft' }, -1, 4)).toEqual({ kind: 'move', index: 3 });
        expect(chartMarkKey({ key: 'ArrowUp' }, -1, 4)).toEqual({ kind: 'move', index: 3 });
        expect(chartMarkKey({ key: 'ArrowUp' }, 9, 4)).toEqual({ kind: 'move', index: 3 });
    });

    it('goes to the ends with Home and End', () => {
        expect(chartMarkKey({ key: 'Home' }, 2, 4)).toEqual({ kind: 'move', index: 0 });
        expect(chartMarkKey({ key: 'End' }, -1, 4)).toEqual({ kind: 'move', index: 3 });
    });

    it('lets go with Escape and presses with Enter or Space, once', () => {
        expect(chartMarkKey({ key: 'Escape' }, 2, 4)).toEqual({ kind: 'release' });
        expect(chartMarkKey({ key: 'Escape' }, -1, 4)).toBeNull();
        expect(chartMarkKey({ key: 'Enter' }, 2, 4)).toEqual({ kind: 'press' });
        expect(chartMarkKey({ key: ' ' }, 2, 4)).toEqual({ kind: 'press' });
        expect(chartMarkKey({ key: 'Enter', repeat: true }, 2, 4)).toEqual({ kind: 'held' });
        expect(chartMarkKey({ key: ' ' }, -1, 4)).toBeNull();
    });

    it('leaves a modified key, an unknown key and a chart with no marks to the browser', () => {
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey'] as const) {
            expect(chartMarkKey({ key: 'ArrowRight', [modifier]: true }, 0, 4)).toBeNull();
            expect(chartMarkKey({ key: 'Home', [modifier]: true }, 2, 4)).toBeNull();
        }
        expect(chartMarkKey({ key: 'a' }, 0, 4)).toBeNull();
        expect(chartMarkKey({ key: 'ArrowRight' }, -1, 0)).toBeNull();
    });
});

describe('onNextKeydown', () => {
    it('calls back once, on the next keydown anywhere, before the page hears it', () => {
        const onKey = vi.fn();
        const order: string[] = [];
        const page = (): void => {
            order.push(onKey.mock.calls.length ? 'page after' : 'page before');
        };
        document.body.addEventListener('keydown', page);
        onNextKeydown(onKey);
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        expect(onKey).toHaveBeenCalledTimes(1);
        expect(order).toEqual(['page after', 'page after']);
        document.body.removeEventListener('keydown', page);
    });

    it('calls nothing once disarmed', () => {
        const onKey = vi.fn();
        onNextKeydown(onKey)();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
        expect(onKey).not.toHaveBeenCalled();
    });
});
