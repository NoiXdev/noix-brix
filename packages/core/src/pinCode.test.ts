import { describe, expect, it } from 'vitest';
import { filterPinFieldText, pinFieldCharacterPattern } from './pinCode';

describe('filterPinFieldText', () => {
    it('filters digits as the field always has', () => {
        expect(filterPinFieldText('12ab-34')).toBe('1234');
        expect(filterPinFieldText('12ab-34', { uppercase: true })).toBe('1234');
        expect(filterPinFieldText('')).toBe('');
    });

    it('keeps ASCII letters and digits in the alphanumeric set', () => {
        expect(filterPinFieldText('k7-rx 2m4q', { charset: 'alphanumeric' })).toBe('k7rx2m4q');
    });

    it('upper-cases the kept letters when asked', () => {
        expect(filterPinFieldText('k7-rx 2m4q', { charset: 'alphanumeric', uppercase: true })).toBe(
            'K7RX2M4Q',
        );
    });

    it('refuses every character outside ASCII', () => {
        const raw = 'éßı٣３ K';
        expect(filterPinFieldText(raw, { charset: 'alphanumeric' })).toBe('K');
        expect(filterPinFieldText(raw, { charset: 'alphanumeric', uppercase: true })).toBe('K');
    });
});

describe('pinFieldCharacterPattern', () => {
    it('gives the one-character pattern of each set', () => {
        const cases: [Parameters<typeof pinFieldCharacterPattern>[0], string][] = [
            [undefined, '\\d'],
            [{ uppercase: true }, '\\d'],
            [{ charset: 'alphanumeric' }, '[A-Za-z0-9]'],
            [{ charset: 'alphanumeric', uppercase: true }, '[A-Z0-9]'],
        ];
        for (const [options, expected] of cases) {
            const pattern = pinFieldCharacterPattern(options);
            expect(pattern).toBe(expected);
            expect(new RegExp(`^${pattern}$`, 'v').test('7')).toBe(true);
        }
    });
});
