import { describe, expect, it } from 'vitest';
import {
    SCATTER_BUBBLE_MIN_RADIUS,
    SCATTER_BUBBLE_RADIUS,
    bubbleRadius,
    scatterKeyAction,
    scatterOrder,
} from './scatterChart';

const key = (name: string, init: Partial<KeyboardEvent> = {}) => ({
    key: name,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    ...init,
});

const at = (...xs: number[]) => xs.map((x) => ({ x, y: 1 }));
const SERIES = [
    { points: at(3, 1, 2, 2) },
    { points: at(0.5, 2.4, 4) },
    { points: at() },
    { points: at(10) },
];
const ALL = [true, true, true, true];

describe('bubbleRadius', () => {
    it('gives the largest size the largest radius, and keeps area in proportion', () => {
        expect(bubbleRadius(9, 9)).toBe(SCATTER_BUBBLE_RADIUS);
        const quarter = bubbleRadius(2.25, 9);
        expect(quarter).toBeCloseTo(SCATTER_BUBBLE_RADIUS / 2);
    });

    it('never draws under the smallest radius, nor for a size that is not above 0', () => {
        expect(bubbleRadius(0.0001, 100)).toBe(SCATTER_BUBBLE_MIN_RADIUS);
        expect(bubbleRadius(0, 5)).toBe(SCATTER_BUBBLE_MIN_RADIUS);
        expect(bubbleRadius(-1, 5)).toBe(SCATTER_BUBBLE_MIN_RADIUS);
        expect(bubbleRadius(Number.NaN, 5)).toBe(SCATTER_BUBBLE_MIN_RADIUS);
        expect(bubbleRadius(undefined, 5)).toBe(SCATTER_BUBBLE_MIN_RADIUS);
    });
});

describe('scatterOrder', () => {
    it("orders each series' points by x, a tie in the caller's order, and skips a value that is not a number", () => {
        expect(
            scatterOrder([
                {
                    points: [
                        { x: 3, y: 1 },
                        { x: 1, y: 1 },
                        { x: Number.NaN, y: 1 },
                        { x: 1, y: 2 },
                        { x: 2, y: Number.POSITIVE_INFINITY },
                    ],
                },
            ]),
        ).toEqual([[1, 3, 0]]);
    });
});

describe('scatterKeyAction', () => {
    it('arrives as a listbox does: forward on the first point, back on the last', () => {
        for (const name of ['ArrowRight', 'ArrowDown', 'Home']) {
            expect(scatterKeyAction(key(name), null, SERIES, ALL), name).toEqual({
                kind: 'move',
                place: { series: 0, point: 1 },
            });
        }
        for (const name of ['ArrowLeft', 'ArrowUp', 'End']) {
            expect(scatterKeyAction(key(name), null, SERIES, ALL), name).toEqual({
                kind: 'move',
                place: { series: 3, point: 0 },
            });
        }
        expect(scatterKeyAction(key('ArrowDown'), null, SERIES, [false, true, true, true])).toEqual(
            { kind: 'move', place: { series: 1, point: 0 } },
        );
        expect(scatterKeyAction(key('ArrowUp'), null, SERIES, [true, true, true, false])).toEqual({
            kind: 'move',
            place: { series: 1, point: 2 },
        });
    });

    it('walks a series in x and clamps at its ends', () => {
        const at = (point: number) => ({ series: 0, point });
        expect(scatterKeyAction(key('ArrowRight'), at(1), SERIES, ALL)).toEqual({
            kind: 'move',
            place: at(2),
        });
        expect(scatterKeyAction(key('ArrowRight'), at(3), SERIES, ALL)).toEqual({
            kind: 'move',
            place: at(0),
        });
        expect(scatterKeyAction(key('ArrowRight'), at(0), SERIES, ALL)).toEqual({
            kind: 'move',
            place: at(0),
        });
        expect(scatterKeyAction(key('ArrowLeft'), at(1), SERIES, ALL)).toEqual({
            kind: 'move',
            place: at(1),
        });
        expect(scatterKeyAction(key('Home'), at(0), SERIES, ALL)).toEqual({
            kind: 'move',
            place: at(1),
        });
        expect(scatterKeyAction(key('End'), at(1), SERIES, ALL)).toEqual({
            kind: 'move',
            place: at(0),
        });
    });

    it('moves ArrowDown to the next shown series and ArrowUp to the previous, as the pie and the radar do, and clamps', () => {
        expect(scatterKeyAction(key('ArrowDown'), { series: 0, point: 2 }, SERIES, ALL)).toEqual({
            kind: 'move',
            place: { series: 1, point: 1 },
        });
        // An empty series is passed over.
        expect(scatterKeyAction(key('ArrowDown'), { series: 1, point: 0 }, SERIES, ALL)).toEqual({
            kind: 'move',
            place: { series: 3, point: 0 },
        });
        expect(scatterKeyAction(key('ArrowDown'), { series: 3, point: 0 }, SERIES, ALL)).toEqual({
            kind: 'move',
            place: { series: 3, point: 0 },
        });
        expect(scatterKeyAction(key('ArrowUp'), { series: 0, point: 1 }, SERIES, ALL)).toEqual({
            kind: 'move',
            place: { series: 0, point: 1 },
        });
        // A hidden series is passed over too.
        expect(
            scatterKeyAction(key('ArrowUp'), { series: 3, point: 0 }, SERIES, [
                true,
                false,
                true,
                true,
            ]),
        ).toEqual({ kind: 'move', place: { series: 0, point: 0 } });
    });

    it('gives a tie in distance to the earlier point in x', () => {
        const series = [{ points: at(2) }, { points: at(3, 1) }];
        expect(
            scatterKeyAction(key('ArrowDown'), { series: 0, point: 0 }, series, [true, true]),
        ).toEqual({ kind: 'move', place: { series: 1, point: 1 } });
    });

    it('lets the active point go with Escape, and leaves the rest to the page', () => {
        expect(scatterKeyAction(key('Escape'), { series: 0, point: 0 }, SERIES, ALL)).toEqual({
            kind: 'release',
        });
        expect(scatterKeyAction(key('Escape'), null, SERIES, ALL)).toBeNull();
        expect(scatterKeyAction(key('Enter'), null, SERIES, ALL)).toBeNull();
        expect(scatterKeyAction(key('ArrowRight', { altKey: true }), null, SERIES, ALL)).toBeNull();
        expect(scatterKeyAction(key('Home', { ctrlKey: true }), null, SERIES, ALL)).toBeNull();
        expect(
            scatterKeyAction(key('ArrowRight'), null, SERIES, [false, false, false, false]),
        ).toBeNull();
    });

    it('starts again from the first series when the held point is gone or hidden', () => {
        expect(scatterKeyAction(key('ArrowRight'), { series: 1, point: 9 }, SERIES, ALL)).toEqual({
            kind: 'move',
            place: { series: 0, point: 1 },
        });
        expect(
            scatterKeyAction(key('ArrowRight'), { series: 1, point: 0 }, SERIES, [
                true,
                false,
                true,
                true,
            ]),
        ).toEqual({ kind: 'move', place: { series: 0, point: 1 } });
    });
});
