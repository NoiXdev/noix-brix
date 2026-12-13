import { describe, expect, it } from 'vitest';
import { foldSearch } from './searchFold';

// The module's promise, from its docblock: lower case that does not depend on the locale, `ß`
// written as `ss`, and every diacritic taken off, so an accented spelling and a plain one meet.

describe('foldSearch', () => {
    it('lowers the case, writes ß as ss and takes the accents off', () => {
        expect(foldSearch('Müller Straße ÉCOLE')).toBe('muller strasse ecole');
    });

    it('folds a combining mark the same way as a precomposed letter', () => {
        // `u` followed by U+0308 COMBINING DIAERESIS, built from its code point so that the two
        // spellings cannot be told apart only by an invisible character in the source.
        const combining = `Mu${String.fromCodePoint(0x308)}ller`;
        expect(combining).not.toBe('Müller');
        expect(foldSearch(combining)).toBe(foldSearch('Müller'));
    });

    it('writes the capital sharp s as ss too', () => {
        expect(foldSearch('STRAẞE')).toBe('strasse');
    });

    it('lowers the case without the locale: a dotted capital I is an i', () => {
        expect(foldSearch('İNGRID')).toBe('ingrid');
    });

    it('leaves a letter with no canonical decomposition as it is', () => {
        expect(foldSearch('Ø ø Ł ł Æ æ ı')).toBe('ø ø ł ł æ æ ı');
        expect(foldSearch('Søren')).not.toBe(foldSearch('soren'));
    });

    it('leaves plain text and spaces as they are, apart from the case', () => {
        expect(foldSearch('  Spoke wrench 15 ')).toBe('  spoke wrench 15 ');
        expect(foldSearch('')).toBe('');
    });
});
