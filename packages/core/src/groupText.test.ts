import { describe, expect, it } from 'vitest';
import { groupText } from './groupText';

describe('groupText', () => {
    it('groups a key in runs of four from the start', () => {
        expect(groupText('4F7A9C2E81B05D36', 4)).toBe('4F7A 9C2E 81B0 5D36');
    });

    it('leaves the last run shorter', () => {
        expect(groupText('ABCDEFGHIJ', 4)).toBe('ABCD EFGH IJ');
    });

    it('gives the empty string for the empty string', () => {
        expect(groupText('', 4)).toBe('');
    });

    it('joins with the separator it is given', () => {
        expect(groupText('ABCDEFGH', 4, '-')).toBe('ABCD-EFGH');
    });

    it('counts code points, so an astral character is one', () => {
        expect(groupText('a😀bc', 2)).toBe('a😀 bc');
    });

    it('leaves a value shorter than one run as it is', () => {
        expect(groupText('AB', 5)).toBe('AB');
    });

    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
        'throws a RangeError for a size of %s',
        (size) => {
            expect(() => groupText('ABCD', size)).toThrow(RangeError);
        },
    );
});
