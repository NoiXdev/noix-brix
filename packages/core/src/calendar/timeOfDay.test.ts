import { describe, expect, it } from 'vitest';
import {
    formatTime,
    hourOptions,
    isWholeTime,
    minuteOptions,
    parseTime,
    parseTypedTime,
} from './timeOfDay';

describe('parseTime', () => {
    it('reads a whole hh:mm', () => {
        expect(parseTime('09:30')).toEqual({ hour: 9, minute: 30 });
        expect(parseTime('00:00')).toEqual({ hour: 0, minute: 0 });
        expect(parseTime('23:59')).toEqual({ hour: 23, minute: 59 });
    });

    it('reads a single-digit hour, because that is how a person types one', () => {
        expect(parseTime('9:30')).toEqual({ hour: 9, minute: 30 });
    });

    it('reads the colon-free forms a numeric keypad produces', () => {
        expect(parseTime('0930')).toEqual({ hour: 9, minute: 30 });
        expect(parseTime('930')).toEqual({ hour: 9, minute: 30 });
        expect(parseTime('2359')).toEqual({ hour: 23, minute: 59 });
        expect(parseTime('000')).toEqual({ hour: 0, minute: 0 });
    });

    it('rejects a colon-free form out of range or too short or too long', () => {
        expect(parseTime('2400')).toBeNull();
        expect(parseTime('0960')).toBeNull();
        expect(parseTime('093')).toBeNull();
        expect(parseTime('09300')).toBeNull();
        expect(parseTime('93')).toBeNull();
    });

    it('does not read a minute that is still being typed', () => {
        expect(parseTime('9:3')).toBeNull();
        expect(parseTime('09:3')).toBeNull();
        expect(parseTime('09:')).toBeNull();
        expect(parseTime('9')).toBeNull();
    });

    it('accepts seconds and drops them', () => {
        expect(parseTime('09:30:00')).toEqual({ hour: 9, minute: 30 });
        expect(parseTime('09:30:59')).toEqual({ hour: 9, minute: 30 });
        expect(parseTime('09:30:60')).toBeNull();
    });

    it('rejects an hour or minute out of range', () => {
        expect(parseTime('24:00')).toBeNull();
        expect(parseTime('09:60')).toBeNull();
    });

    it('answers null for empty text, which is not a time (the caller tells empty from invalid)', () => {
        expect(parseTime('')).toBeNull();
        expect(parseTime('   ')).toBeNull();
    });

    it('ignores the spaces around the text', () => {
        expect(parseTime(' 09:30 ')).toEqual({ hour: 9, minute: 30 });
    });

    it('rejects anything that is not digits and colons', () => {
        expect(parseTime('09.30')).toBeNull();
        expect(parseTime('ab:cd')).toBeNull();
        expect(parseTime('09:30pm')).toBeNull();
    });
});

describe('formatTime', () => {
    it('pads both halves to two digits', () => {
        expect(formatTime({ hour: 9, minute: 5 })).toBe('09:05');
        expect(formatTime({ hour: 0, minute: 0 })).toBe('00:00');
        expect(formatTime({ hour: 23, minute: 59 })).toBe('23:59');
    });
});

describe('isWholeTime', () => {
    it('is true exactly where parseTime reads a time', () => {
        expect(isWholeTime('09:30')).toBe(true);
        expect(isWholeTime('9:30')).toBe(true);
        expect(isWholeTime('09:30:00')).toBe(true);
        expect(isWholeTime('9:3')).toBe(false);
        expect(isWholeTime('24:00')).toBe(false);
        expect(isWholeTime('')).toBe(false);
    });
});

describe('hourOptions', () => {
    it('lists the twenty-four hours, padded', () => {
        const hours = hourOptions();
        expect(hours).toHaveLength(24);
        expect(hours[0]).toBe('00');
        expect(hours[9]).toBe('09');
        expect(hours[23]).toBe('23');
    });
});

describe('minuteOptions', () => {
    it('lists the quarter hours for a step of 15', () => {
        expect(minuteOptions(15)).toEqual(['00', '15', '30', '45']);
    });

    it('lists twelve entries for a step of 5', () => {
        const minutes = minuteOptions(5);
        expect(minutes).toHaveLength(12);
        expect(minutes[1]).toBe('05');
        expect(minutes[11]).toBe('55');
    });

    it('lists all sixty for a step of 1', () => {
        expect(minuteOptions(1)).toHaveLength(60);
    });

    it.each([0, -5, 2.5, 61, Number.NaN])(
        'falls back to quarter hours for a step of %s',
        (step) => {
            expect(minuteOptions(step)).toEqual(['00', '15', '30', '45']);
        },
    );
});

describe('parseTypedTime', () => {
    it('reads the forms people type', () => {
        expect(parseTypedTime('14.45')).toEqual({ hour: 14, minute: 45 });
        expect(parseTypedTime('9.05')).toEqual({ hour: 9, minute: 5 });
        expect(parseTypedTime('14,45')).toEqual({ hour: 14, minute: 45 });
        expect(parseTypedTime('14')).toEqual({ hour: 14, minute: 0 });
        expect(parseTypedTime('7')).toEqual({ hour: 7, minute: 0 });
        expect(parseTypedTime('19:7')).toEqual({ hour: 19, minute: 7 });
        expect(parseTypedTime('0930')).toEqual({ hour: 9, minute: 30 });
        expect(parseTypedTime(' 14:45:30 ')).toEqual({ hour: 14, minute: 45 });
    });

    it('still refuses what is no time', () => {
        for (const text of ['24', '14.60', '1.2.3', '14:', 'noon', '', '14.5', '123456']) {
            expect(parseTypedTime(text), text).toBeNull();
        }
    });

    it('reads only whole forms with short: false', () => {
        expect(parseTypedTime('14.45', { short: false })).toEqual({ hour: 14, minute: 45 });
        expect(parseTypedTime('14,45', { short: false })).toEqual({ hour: 14, minute: 45 });
        expect(parseTypedTime('14:45', { short: false })).toEqual({ hour: 14, minute: 45 });
        for (const text of ['14', '1', '14:3', '19:7', '1:5']) {
            expect(parseTypedTime(text, { short: false }), text).toBeNull();
        }
    });

    it('leaves the live reading strict', () => {
        expect(parseTime('19:7')).toBeNull();
        expect(parseTime('14')).toBeNull();
        expect(parseTime('14.45')).toBeNull();
    });
});
