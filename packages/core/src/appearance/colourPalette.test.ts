import { describe, expect, it } from 'vitest';
import { PALETTE, isPaletteColour, normaliseHex, resolvePalette, spellHex } from './colourPalette';

describe('normaliseHex', () => {
    it('upper-cases a six-digit hex and keeps its hash', () => {
        expect(normaliseHex('#0d4f4f')).toBe('#0D4F4F');
    });

    it('expands a three-digit hex to six', () => {
        expect(normaliseHex('#abc')).toBe('#AABBCC');
    });

    it('accepts a hex typed without the hash', () => {
        expect(normaliseHex('abc')).toBe('#AABBCC');
        expect(normaliseHex('0d4f4f')).toBe('#0D4F4F');
    });

    it('ignores surrounding whitespace', () => {
        expect(normaliseHex('  #abc ')).toBe('#AABBCC');
    });

    it('refuses a hex that is too short, too long or not hexadecimal', () => {
        expect(normaliseHex('#ab')).toBeNull();
        expect(normaliseHex('#abcd')).toBeNull();
        expect(normaliseHex('#abcdefa')).toBeNull();
        expect(normaliseHex('#GGGGGG')).toBeNull();
        expect(normaliseHex('')).toBeNull();
    });
});

describe('PALETTE', () => {
    it('holds fifty colours', () => {
        expect(PALETTE).toHaveLength(50);
    });

    it('has no duplicate', () => {
        expect(new Set(PALETTE).size).toBe(PALETTE.length);
    });

    it('holds only entries that are already normalised', () => {
        for (const colour of PALETTE) {
            expect(normaliseHex(colour), colour).toBe(colour);
        }
    });
});

describe('isPaletteColour', () => {
    it('knows a palette colour however it is written', () => {
        expect(isPaletteColour('#0D4F4F')).toBe(true);
        expect(isPaletteColour('#0d4f4f')).toBe(true);
    });

    it('does not know a colour outside the palette, or no colour', () => {
        expect(isPaletteColour('#123456')).toBe(false);
        expect(isPaletteColour('')).toBe(false);
        expect(isPaletteColour('nonsense')).toBe(false);
    });
});

describe('spellHex', () => {
    it('spells a hex in the asked case', () => {
        expect(spellHex('#0d4f4f', 'upper')).toBe('#0D4F4F');
        expect(spellHex('#ABC', 'lower')).toBe('#aabbcc');
        expect(spellHex('aBc', 'preserve')).toBe('#aaBBcc');
        expect(spellHex('#0d4F4f', 'preserve')).toBe('#0d4F4f');
        expect(spellHex(' 0d4f4f ', 'preserve')).toBe('#0d4f4f');
        expect(spellHex('red', 'upper')).toBeNull();
        expect(spellHex('red', 'preserve')).toBeNull();
    });

    it('agrees with normaliseHex in upper case', () => {
        for (const text of ['#abc', 'ABCDEF', ' #12aB34 ', '#12345', '']) {
            expect(spellHex(text, 'upper')).toBe(normaliseHex(text));
        }
    });
});

describe('resolvePalette', () => {
    it('defaults to the built-in palette', () => {
        expect(resolvePalette().map((s) => s.value)).toEqual([...PALETTE]);
        expect(resolvePalette().every((s) => s.normal === s.value && s.label === undefined)).toBe(
            true,
        );
    });

    it('drops a non-hex and keeps the first of two equal colours', () => {
        const drawn = resolvePalette([
            { value: '#c0392b', label: 'Repair red' },
            { value: 'red' },
            { value: '#C0392B', label: 'Second red' },
            { value: '#abc' },
        ]);
        expect(drawn).toEqual([
            { value: '#c0392b', normal: '#C0392B', label: 'Repair red' },
            { value: '#abc', normal: '#AABBCC', label: undefined },
        ]);
    });

    it('resolves an empty palette to no swatch', () => {
        expect(resolvePalette([])).toEqual([]);
    });
});
