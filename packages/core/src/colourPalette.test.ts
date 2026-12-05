import { describe, expect, it } from 'vitest';
import { PALETTE, isPaletteColour, normaliseHex } from './colourPalette';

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
