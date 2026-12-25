import { describe, expect, it } from 'vitest';
import { POINT_MAP_EMPTY_ZOOM, POINT_MAP_ONE_ZOOM, pointMapFrame } from './pointMap';

const WORKSHOP = { lat: 50.937531, lng: 6.960279 };
const DEPOT = { lat: 50.9413, lng: 6.9583 };
const SUPPLIER = { lat: 50.92, lng: 6.99 };

describe('pointMapFrame', () => {
    it('frames nothing without a point, and leaves out a point a map cannot hold', () => {
        expect(pointMapFrame([])).toEqual({ kind: 'none' });
        expect(
            pointMapFrame([
                { lat: 91, lng: 0 },
                { lat: Number.NaN, lng: 2 },
            ]),
        ).toEqual({
            kind: 'none',
        });
    });

    it('frames one place, and points at one place, as that place', () => {
        expect(pointMapFrame([WORKSHOP])).toEqual({ kind: 'one', center: WORKSHOP });
        expect(pointMapFrame([WORKSHOP, { ...WORKSHOP }])).toEqual({
            kind: 'one',
            center: WORKSHOP,
        });
    });

    it('frames several places by the box round them', () => {
        expect(pointMapFrame([WORKSHOP, DEPOT, SUPPLIER])).toEqual({
            kind: 'bounds',
            southWest: { lat: 50.92, lng: 6.9583 },
            northEast: { lat: 50.9413, lng: 6.99 },
        });
    });

    it('holds a latitude past what the map draws', () => {
        const frame = pointMapFrame([
            { lat: 89, lng: 0 },
            { lat: 0, lng: 1 },
        ]);
        expect(frame.kind).toBe('bounds');
        if (frame.kind === 'bounds') expect(frame.northEast.lat).toBeCloseTo(85.0511287798);
    });

    it("opens at the location map's two zooms", () => {
        expect(POINT_MAP_ONE_ZOOM).toBe(15);
        expect(POINT_MAP_EMPTY_ZOOM).toBe(3);
    });
});
