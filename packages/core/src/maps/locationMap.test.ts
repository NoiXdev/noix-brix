import { describe, expect, it } from 'vitest';
import {
    MAP_LATITUDE_LIMIT,
    attributionParts,
    clampMapPoint,
    formatMapPoint,
    holdMapPoint,
    stepMapPoint,
    wrapLongitude,
} from './locationMap';

const view = { north: 51, south: 50, east: 8, west: 6 };

describe('clampMapPoint', () => {
    it('keeps a point the map can draw as it is', () => {
        expect(clampMapPoint({ lat: 50.5, lng: 7 })).toEqual({ lat: 50.5, lng: 7 });
    });

    it('holds latitude inside the projection and leaves longitude alone', () => {
        expect(clampMapPoint({ lat: 89, lng: 200 })).toEqual({
            lat: MAP_LATITUDE_LIMIT,
            lng: 200,
        });
        expect(clampMapPoint({ lat: -89, lng: -181 })).toEqual({
            lat: -MAP_LATITUDE_LIMIT,
            lng: -181,
        });
    });

    it('is the Web Mercator limit', () => {
        expect(MAP_LATITUDE_LIMIT).toBeCloseTo(85.0511287798, 9);
    });
});

describe('wrapLongitude', () => {
    it('keeps a longitude inside the turn as it is', () => {
        expect(wrapLongitude(6.96)).toBe(6.96);
        expect(wrapLongitude(-179.5)).toBe(-179.5);
    });

    it('wraps a longitude past the date line round to its far side', () => {
        expect(wrapLongitude(181)).toBe(-179);
        expect(wrapLongitude(-181)).toBe(179);
        expect(wrapLongitude(214.1)).toBeCloseTo(-145.9, 10);
    });

    it('takes a copy of the world a whole turn away back to the first', () => {
        expect(wrapLongitude(366.96)).toBeCloseTo(6.96, 10);
        expect(wrapLongitude(-713.04)).toBeCloseTo(6.96, 10);
    });

    it('gives -180 for 180 and every odd half turn', () => {
        expect(wrapLongitude(180)).toBe(-180);
        expect(wrapLongitude(-180)).toBe(-180);
        expect(wrapLongitude(540)).toBe(-180);
    });
});

describe('holdMapPoint', () => {
    it('clamps latitude, wraps longitude and rounds both to eight places', () => {
        expect(holdMapPoint({ lat: 89, lng: 181.123456789123 })).toEqual({
            lat: 85.05112878,
            lng: -178.87654321,
        });
        expect(holdMapPoint({ lat: 50.93753112345678, lng: 6.960279 })).toEqual({
            lat: 50.93753112,
            lng: 6.960279,
        });
    });
});

describe('stepMapPoint', () => {
    it('moves by a twentieth of the view', () => {
        expect(stepMapPoint({ lat: 50.5, lng: 7 }, view, 'up', false)).toEqual({
            lat: 50.55,
            lng: 7,
        });
        expect(stepMapPoint({ lat: 50.5, lng: 7 }, view, 'down', false)).toEqual({
            lat: 50.45,
            lng: 7,
        });
        expect(stepMapPoint({ lat: 50.5, lng: 7 }, view, 'right', false)).toEqual({
            lat: 50.5,
            lng: 7.1,
        });
        expect(stepMapPoint({ lat: 50.5, lng: 7 }, view, 'left', false)).toEqual({
            lat: 50.5,
            lng: 6.9,
        });
    });

    it('moves by a quarter of the view when the step is large', () => {
        expect(stepMapPoint({ lat: 50.5, lng: 7 }, view, 'up', true)).toEqual({
            lat: 50.75,
            lng: 7,
        });
        expect(stepMapPoint({ lat: 50.5, lng: 7 }, view, 'left', true)).toEqual({
            lat: 50.5,
            lng: 6.5,
        });
    });

    it('stops at the latitude the map can draw', () => {
        const world = { north: 85, south: -85, east: 180, west: -180 };
        expect(stepMapPoint({ lat: 84, lng: 179 }, world, 'up', true).lat).toBe(85.05112878);
    });

    it('crosses the date line rather than stopping at it', () => {
        const near = { north: 1, south: -1, east: 181, west: 179 };
        expect(stepMapPoint({ lat: 0, lng: 179.95 }, near, 'right', false).lng).toBe(-179.95);
        expect(stepMapPoint({ lat: 0, lng: -179.95 }, near, 'left', false).lng).toBe(179.95);
    });

    it('never moves a point beyond the limit against its direction', () => {
        expect(stepMapPoint({ lat: 89, lng: 7 }, view, 'up', false).lat).toBe(89);
        expect(stepMapPoint({ lat: -89, lng: 7 }, view, 'down', false).lat).toBe(-89);
        expect(stepMapPoint({ lat: 89, lng: 7 }, view, 'down', false).lat).toBe(85.05112878);
        expect(stepMapPoint({ lat: 89, lng: 7 }, view, 'right', false)).toEqual({
            lat: 89,
            lng: 7.1,
        });
    });

    it('never writes a long binary tail into the step', () => {
        const step = stepMapPoint({ lat: 0.1, lng: 0.2 }, view, 'up', false);
        expect(step.lat).toBe(0.15);
    });
});

describe('attributionParts', () => {
    it('takes a string as one part of plain text', () => {
        expect(attributionParts('Tiles © Example')).toEqual([{ text: 'Tiles © Example' }]);
    });

    it('keeps a web address as a link', () => {
        expect(
            attributionParts([
                { text: 'Tiles ©' },
                { text: 'Example Maps', href: 'https://tiles.example/about' },
            ]),
        ).toEqual([
            { text: 'Tiles ©' },
            { text: 'Example Maps', href: 'https://tiles.example/about' },
        ]);
    });

    it('draws any other address as text, so a script address is never a link', () => {
        expect(
            attributionParts([
                { text: 'a', href: 'javascript:alert(1)' },
                { text: 'b', href: 'not an address' },
                { text: 'c', href: ' http://tiles.example ' },
            ]),
        ).toEqual([{ text: 'a' }, { text: 'b' }, { text: 'c', href: 'http://tiles.example' }]);
    });

    it('drops parts with no text', () => {
        expect(attributionParts([{ text: '' }, { text: 'x' }])).toEqual([{ text: 'x' }]);
    });
});

describe('formatMapPoint', () => {
    it('writes both coordinates at six places, in their shortest form', () => {
        expect(formatMapPoint({ lat: 50.9379181234, lng: 6.9614 })).toEqual({
            lat: '50.937918',
            lng: '6.9614',
        });
    });
});
