import { describe, expect, it } from 'vitest';
import {
    clampPrecision,
    coordinateInRange,
    formatCoordinate,
    holdableLocation,
    locateErrorCode,
    parseCoordinate,
    parseCoordinatePair,
    roundCoordinate,
    roundTypedCoordinate,
} from './coordinates';

describe('parseCoordinate', () => {
    it('reads empty text as empty', () => {
        expect(parseCoordinate('')).toEqual({ kind: 'empty' });
        expect(parseCoordinate('   ')).toEqual({ kind: 'empty' });
    });

    it('reads a point decimal and counts its decimal places', () => {
        expect(parseCoordinate('50.937531')).toEqual({
            kind: 'number',
            value: 50.937531,
            decimals: 6,
        });
        expect(parseCoordinate(' 6.96 ')).toEqual({ kind: 'number', value: 6.96, decimals: 2 });
        expect(parseCoordinate('51')).toEqual({ kind: 'number', value: 51, decimals: 0 });
        expect(parseCoordinate('.5')).toEqual({ kind: 'number', value: 0.5, decimals: 1 });
    });

    it('reads a lone comma as the decimal mark', () => {
        expect(parseCoordinate('50,9375')).toEqual({ kind: 'number', value: 50.9375, decimals: 4 });
    });

    it('reads a sign, the minus sign included', () => {
        expect(parseCoordinate('-33.8')).toEqual({ kind: 'number', value: -33.8, decimals: 1 });
        expect(parseCoordinate('+7.5')).toEqual({ kind: 'number', value: 7.5, decimals: 1 });
        expect(parseCoordinate('−33.8')).toEqual({ kind: 'number', value: -33.8, decimals: 1 });
    });

    it('refuses what is not one decimal number', () => {
        for (const text of [
            '7,01,29',
            '50.9,3',
            'abc',
            '1e3',
            '50.',
            '-',
            '50 6',
            '1.2.3',
            ',5,',
        ]) {
            expect(parseCoordinate(text)).toEqual({ kind: 'unreadable' });
        }
    });

    it('reads a number however far out of range, which the range check refuses', () => {
        expect(parseCoordinate('95.2')).toEqual({ kind: 'number', value: 95.2, decimals: 1 });
    });
});

describe('parseCoordinatePair', () => {
    it('splits a pair at a comma followed by a space', () => {
        expect(parseCoordinatePair('50.937531, 6.960279')).toEqual(['50.937531', '6.960279']);
    });

    it('splits a pair at a semicolon, a tab or a space', () => {
        expect(parseCoordinatePair('50.937531;6.960279')).toEqual(['50.937531', '6.960279']);
        expect(parseCoordinatePair('50.937531 ; 6.960279')).toEqual(['50.937531', '6.960279']);
        expect(parseCoordinatePair('50.937531\t6.960279')).toEqual(['50.937531', '6.960279']);
        expect(parseCoordinatePair('50.937531 6.960279')).toEqual(['50.937531', '6.960279']);
        expect(parseCoordinatePair(' 50,9375 6,9602 ')).toEqual(['50,9375', '6,9602']);
    });

    it('splits at a comma with a tab or spaces on either side of it', () => {
        expect(parseCoordinatePair('50.9,\t6.9')).toEqual(['50.9', '6.9']);
        expect(parseCoordinatePair('50.9 ,6.9')).toEqual(['50.9', '6.9']);
        expect(parseCoordinatePair('50.9 , 6.9')).toEqual(['50.9', '6.9']);
        expect(parseCoordinatePair('50.9\t6.9')).toEqual(['50.9', '6.9']);
    });

    it('splits at a single comma between two point decimals', () => {
        expect(parseCoordinatePair('50.937531,6.960279')).toEqual(['50.937531', '6.960279']);
    });

    it('splits two comma decimals at their middle comma', () => {
        expect(parseCoordinatePair('50,9375,6,9602')).toEqual(['50,9375', '6,9602']);
    });

    it('takes nothing that is not two readable numbers', () => {
        for (const text of ['50.937531', '50,9375', '7,01,29', 'a, b', '1, 2, 3', '50.9,', '']) {
            expect(parseCoordinatePair(text)).toBeNull();
        }
    });
});

describe('writing', () => {
    it('rounds half away from zero to the precision', () => {
        expect(roundCoordinate(50.93753124, 6)).toBe(50.937531);
        expect(roundCoordinate(6.9602785, 6)).toBe(6.960279);
        expect(roundCoordinate(-6.9602785, 6)).toBe(-6.960279);
        expect(roundCoordinate(51.25, 0)).toBe(51);
    });

    it('rounds an exact typed half away from zero, whatever its binary form', () => {
        expect(roundCoordinate(32.6573065, 6)).toBe(32.657307);
        expect(roundCoordinate(-32.6573065, 6)).toBe(-32.657307);
        expect(roundCoordinate(-16.3381825, 6)).toBe(-16.338183);
        expect(roundCoordinate(65.0776145, 6)).toBe(65.077615);
        expect(roundCoordinate(1.005, 2)).toBe(1.01);
        expect(roundCoordinate(-1.005, 2)).toBe(-1.01);
        expect(roundCoordinate(2.675, 2)).toBe(2.68);
        expect(roundCoordinate(0.5, 0)).toBe(1);
        expect(roundCoordinate(-0.5, 0)).toBe(-1);
    });

    it('rounds typed text on its own digits, however many there are', () => {
        expect(roundTypedCoordinate('50.1234564999999999', 6)).toBe(50.123456);
        expect(roundTypedCoordinate('50.1234565000000001', 6)).toBe(50.123457);
        expect(roundTypedCoordinate('-50.1234565', 6)).toBe(-50.123457);
        expect(roundTypedCoordinate('−1,005', 2)).toBe(-1.01);
        expect(roundTypedCoordinate('.5', 0)).toBe(1);
        expect(roundTypedCoordinate('89.9999995', 6)).toBe(90);
        expect(Object.is(roundTypedCoordinate('-0.0000001', 6), 0)).toBe(true);
        expect(roundTypedCoordinate('north', 6)).toBeUndefined();
        expect(roundTypedCoordinate('1e3', 6)).toBeUndefined();
        expect(roundTypedCoordinate('', 6)).toBeUndefined();
    });

    it('keeps the ends of the ranges and never writes a negative zero', () => {
        expect(roundCoordinate(89.9999995, 6)).toBe(90);
        expect(roundCoordinate(179.9999995, 6)).toBe(180);
        expect(roundCoordinate(-179.9999995, 6)).toBe(-180);
        expect(Object.is(roundCoordinate(-0.0000001, 6), 0)).toBe(true);
        expect(Object.is(roundCoordinate(-0, 6), 0)).toBe(true);
        expect(roundCoordinate(0.00000001, 8)).toBe(0.00000001);
        expect(roundCoordinate(1e-7, 8)).toBe(1e-7);
    });

    it('writes a point and the shortest form, never an exponent or a negative zero', () => {
        expect(formatCoordinate(50.9375, 6)).toBe('50.9375');
        expect(formatCoordinate(51.2, 6)).toBe('51.2');
        expect(formatCoordinate(51, 6)).toBe('51');
        expect(formatCoordinate(0.00000001, 8)).toBe('0.00000001');
        expect(formatCoordinate(-0.0000001, 6)).toBe('0');
        expect(formatCoordinate(-33.86, 6)).toBe('-33.86');
    });

    it('clamps a precision into 0 to 8', () => {
        expect(clampPrecision(6)).toBe(6);
        expect(clampPrecision(-1)).toBe(0);
        expect(clampPrecision(12)).toBe(8);
        expect(clampPrecision(3.7)).toBe(3);
        expect(clampPrecision(Number.NaN)).toBe(6);
        expect(clampPrecision(Number.POSITIVE_INFINITY)).toBe(8);
        expect(clampPrecision(Number.NEGATIVE_INFINITY)).toBe(0);
    });
});

describe('ranges', () => {
    it('takes latitude from -90 to 90 and longitude from -180 to 180, ends included', () => {
        expect(coordinateInRange('lat', 90)).toBe(true);
        expect(coordinateInRange('lat', -90)).toBe(true);
        expect(coordinateInRange('lat', 90.000001)).toBe(false);
        expect(coordinateInRange('lng', 180)).toBe(true);
        expect(coordinateInRange('lng', -180.5)).toBe(false);
        expect(coordinateInRange('lng', Number.NaN)).toBe(false);
    });

    it('holds a location only when both coordinates are finite and in range', () => {
        expect(holdableLocation({ lat: 50.9, lng: 6.9 })).toBe(true);
        expect(holdableLocation({ lat: 95, lng: 6.9 })).toBe(false);
        expect(holdableLocation({ lat: 50.9, lng: Number.POSITIVE_INFINITY })).toBe(false);
        expect(holdableLocation(null)).toBe(false);
        expect(holdableLocation({ lat: '50' as unknown as number, lng: 6 })).toBe(false);
    });
});

describe('locateErrorCode', () => {
    it('names the browser codes, and anything else unavailable', () => {
        expect(locateErrorCode(1)).toBe('denied');
        expect(locateErrorCode(2)).toBe('unavailable');
        expect(locateErrorCode(3)).toBe('timeout');
        expect(locateErrorCode(0)).toBe('unavailable');
    });
});
