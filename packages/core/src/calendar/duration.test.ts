import { describe, expect, it } from 'vitest';
import {
    formatDuration,
    formatDurationSeconds,
    parseDuration,
    parseDurationSeconds,
} from './duration';

const minutes = (value: number) => ({ kind: 'minutes', minutes: value });
const unreadable = { kind: 'unreadable' };

describe('parseDuration', () => {
    it('reads hours and minutes with a colon', () => {
        expect(parseDuration('1:30')).toEqual(minutes(90));
        expect(parseDuration('0:05')).toEqual(minutes(5));
        expect(parseDuration('12:00')).toEqual(minutes(720));
    });

    it('keeps hours past 24 as hours', () => {
        expect(parseDuration('26:15')).toEqual(minutes(1575));
    });

    it('refuses a minute past 59 and a single minute digit after a colon', () => {
        expect(parseDuration('1:60')).toEqual(unreadable);
        expect(parseDuration('1:5')).toEqual(unreadable);
    });

    it('reads a decimal number of hours with a comma or a point', () => {
        expect(parseDuration('1,5')).toEqual(minutes(90));
        expect(parseDuration('1.5')).toEqual(minutes(90));
        expect(parseDuration('0,25')).toEqual(minutes(15));
    });

    it('reads 1.30 as a decimal: only a colon separates hours from minutes', () => {
        expect(parseDuration('1.30')).toEqual(minutes(78));
    });

    it('reads a bare number as hours', () => {
        expect(parseDuration('2')).toEqual(minutes(120));
        expect(parseDuration('0')).toEqual(minutes(0));
    });

    it('reads minutes and hours by their unit', () => {
        expect(parseDuration('90m')).toEqual(minutes(90));
        expect(parseDuration('90 min')).toEqual(minutes(90));
        expect(parseDuration('90 MIN')).toEqual(minutes(90));
        expect(parseDuration('1h')).toEqual(minutes(60));
        expect(parseDuration('1,5 h')).toEqual(minutes(90));
    });

    it('reads hours and minutes by their units', () => {
        expect(parseDuration('1h 30m')).toEqual(minutes(90));
        expect(parseDuration('1 h 30 min')).toEqual(minutes(90));
        expect(parseDuration('1h30')).toEqual(minutes(90));
        expect(parseDuration('1h 75')).toEqual(unreadable);
        expect(parseDuration('1h 75m')).toEqual(unreadable);
    });

    it('rounds a fraction of a minute to the nearest, a half up', () => {
        expect(parseDuration('0,01')).toEqual(minutes(1)); // 0.6 minutes
        expect(parseDuration('1,5m')).toEqual(minutes(2)); // a half rounds up
        expect(parseDuration('1,49m')).toEqual(minutes(1));
        // Exact decimal arithmetic: no float drift at a half.
        expect(parseDuration('0,175')).toEqual(minutes(11)); // 10.5 minutes
    });

    it('refuses a duration that is not zero but rounds to zero', () => {
        expect(parseDuration('0,005')).toEqual(unreadable); // 0.3 minutes
        expect(parseDuration('0,0083')).toEqual(unreadable);
        expect(parseDuration('0.4m')).toEqual(unreadable);
        expect(parseDuration('0,00')).toEqual(minutes(0));
        expect(parseDuration('0m')).toEqual(minutes(0));
    });

    it('ignores surrounding space', () => {
        expect(parseDuration('  1:30 ')).toEqual(minutes(90));
    });

    it('reads blank text as empty, never as 0', () => {
        expect(parseDuration('')).toEqual({ kind: 'empty' });
        expect(parseDuration('  ')).toEqual({ kind: 'empty' });
    });

    it('refuses a negative', () => {
        expect(parseDuration('-1')).toEqual(unreadable);
        expect(parseDuration('−1:30')).toEqual(unreadable);
        expect(parseDuration('-90m')).toEqual(unreadable);
    });

    it('refuses everything else', () => {
        for (const text of ['1,5,0', '1:30h', 'one hour', '1d', '1.', ':30', '1 30', 'h'])
            expect(parseDuration(text), text).toEqual(unreadable);
    });

    it('refuses a value past the safe integer range', () => {
        expect(parseDuration('9999999999999')).toEqual(unreadable); // thirteen digits
        expect(parseDuration('999999999999:00')).toEqual(minutes(59999999999940));
        expect(parseDuration('999999999999m')).toEqual(minutes(999999999999));
    });
});

describe('formatDuration', () => {
    it('writes h:mm', () => {
        expect(formatDuration(45)).toBe('0:45');
        expect(formatDuration(90)).toBe('1:30');
        expect(formatDuration(0)).toBe('0:00');
        expect(formatDuration(1575)).toBe('26:15');
    });

    it('round-trips what it writes', () => {
        for (const value of [0, 1, 59, 60, 61, 720, 1575])
            expect(parseDuration(formatDuration(value))).toEqual(minutes(value));
    });

    it('refuses anything but whole minutes from 0', () => {
        expect(() => formatDuration(-1)).toThrow(RangeError);
        expect(() => formatDuration(1.5)).toThrow(RangeError);
        expect(() => formatDuration(Number.NaN)).toThrow(RangeError);
    });
});

describe('parseDurationSeconds', () => {
    const seconds = (value: number) => ({ kind: 'seconds', seconds: value });

    it.each([
        ['30s', 30],
        ['30 sec', 30],
        ['1m 30s', 90],
        ['1M30S', 90],
        ['1 min 30 sec', 90],
        ['5m', 300],
        ['1h', 3600],
        ['1h 5s', 3605],
        ['1d', 86_400],
        ['1d 12h 30m 15s', 131_415],
        ['1,5 h', 5400],
        ['0.5m', 30],
        ['  45s ', 45],
        ['0s', 0],
        // One unit may run past the next; so may the first of several.
        ['90s', 90],
        ['36h', 129_600],
        ['90m 30s', 5430],
        // A half second rounds up.
        ['1,5s', 2],
        ['1.49s', 1],
    ])('reads "%s" as %d', (text, value) => {
        expect(parseDurationSeconds(text)).toEqual(seconds(value));
    });

    it.each([
        // A bare number and a colon form do not say what they count.
        '30',
        '1:30',
        '1m 30',
        '1m 60s',
        '1h 60m',
        '1d 24h',
        '30s 1m',
        '1m 1m',
        '1,5h 30m',
        '-30s',
        '0,4s',
        '1w',
        's',
        'soon',
        '1234567890123s',
        '999999999999d',
    ])('refuses "%s"', (text) => {
        expect(parseDurationSeconds(text)).toEqual(unreadable);
    });

    it('reads blank text as empty, never 0', () => {
        expect(parseDurationSeconds('')).toEqual({ kind: 'empty' });
        expect(parseDurationSeconds('   ')).toEqual({ kind: 'empty' });
    });

    it('leaves the hours and minutes forms without a day', () => {
        expect(parseDuration('1d')).toEqual(unreadable);
        expect(parseDuration('30s')).toEqual(unreadable);
    });
});

describe('formatDurationSeconds', () => {
    it.each([
        [0, '0s'],
        [30, '30s'],
        [90, '1m 30s'],
        [300, '5m'],
        [3600, '1h'],
        [3605, '1h 5s'],
        [86_400, '1d'],
        [90_000, '1d 1h'],
        [131_415, '1d 12h 30m 15s'],
    ])('writes %d as %s, which reads back', (value, text) => {
        expect(formatDurationSeconds(value)).toBe(text);
        expect(parseDurationSeconds(text)).toEqual({ kind: 'seconds', seconds: value });
    });

    it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('refuses %d', (value) => {
        expect(() => formatDurationSeconds(value)).toThrow(RangeError);
    });
});
