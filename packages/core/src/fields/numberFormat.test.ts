import { describe, expect, it } from 'vitest';
import { createNumberFormat } from './numberFormat';

const runtime = (value: number, options?: Intl.NumberFormatOptions): string =>
    new Intl.NumberFormat(undefined, options).format(value);

describe('createNumberFormat', () => {
    it('formats in the locale it is given', () => {
        expect(createNumberFormat('de').format(12345.5)).toBe('12.345,5');
        expect(createNumberFormat('en-US').format(12345.5)).toBe('12,345.5');
    });

    it('takes the runtime’s own locale when none is given or it is empty', () => {
        expect(createNumberFormat().format(12345)).toBe(runtime(12345));
        expect(createNumberFormat('').format(12345)).toBe(runtime(12345));
    });

    it('takes the runtime’s own locale for a tag Intl refuses, instead of throwing', () => {
        expect(() => new Intl.NumberFormat('en_US')).toThrow(RangeError);
        expect(createNumberFormat('en_US').format(12345)).toBe(runtime(12345));
        expect(createNumberFormat('-').format(12345)).toBe(runtime(12345));
    });

    it('keeps the options on the fallback', () => {
        const options = { style: 'percent', maximumFractionDigits: 1 } as const;
        expect(createNumberFormat('en_US', options).format(0.094)).toBe(runtime(0.094, options));
    });

    it('throws an option Intl refuses, as Intl does', () => {
        expect(() => createNumberFormat('de', { style: 'nonsense' as 'decimal' })).toThrow(
            RangeError,
        );
    });
});
