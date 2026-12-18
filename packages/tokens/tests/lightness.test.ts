import { describe, expect, it } from 'vitest';
import { formatHex, parseColor } from '../src/contrast';
import { inGamut, readPolar } from '../src/lightness';

/**
 * The private module the accent and the tone share. The accent's own suites hold the search and
 * the gamut mapping unchanged; this suite holds `readPolar`, which is new, against `./contrast`.
 */
describe('lightness', () => {
    it.each(['oklch(0.7 0.1 200)', 'oklab(0.6 0.05 -0.05)'])(
        'reads an in-gamut oklch() value as contrast.ts does: %s',
        (value) => {
            const read = readPolar(value);
            expect(read).not.toBeNull();
            const mapped = inGamut(read!.lch);
            expect(mapped.hex).toBe(formatHex(parseColor(value)));
            expect(mapped.reduced).toBe(false);
            expect(read!.alpha).toBe(1);
        },
    );

    it('reads an out-of-gamut oklch() value that parseColor refuses', () => {
        const value = 'oklch(0.72 0.3 145)';
        expect(() => parseColor(value)).toThrow();
        const read = readPolar(value)!;
        expect(read.lch).toEqual({ L: 0.72, C: 0.3, h: 145 });
        expect(read.alpha).toBe(1);
        const mapped = inGamut(read.lch);
        expect(mapped.reduced).toBe(true);
        expect(() => parseColor(mapped.hex)).not.toThrow();
    });

    it('reads percentages and an alpha', () => {
        const read = readPolar('oklch(72% 75% 145 / 50%)')!;
        expect(read.lch.L).toBeCloseTo(0.72, 10);
        expect(read.lch.C).toBeCloseTo(0.3, 10);
        expect(read.lch.h).toBe(145);
        expect(read.alpha).toBeCloseTo(0.5, 10);
    });

    it.each(['#fde68a', 'rgb(1 2 3)', 'hsl(48 96% 77%)'])(
        'returns null for any other syntax: %s',
        (value) => {
            expect(readPolar(value)).toBeNull();
        },
    );

    it('throws on a malformed oklch()', () => {
        expect(() => readPolar('oklch(0.5 0.1)')).toThrow();
    });
});
