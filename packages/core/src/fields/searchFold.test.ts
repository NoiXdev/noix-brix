import { describe, expect, it } from 'vitest';
import { foldSearch, splitMatches } from './searchFold';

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

describe('splitMatches', () => {
    const marked = (text: string, query: string): string[] => {
        const parts = splitMatches(text, query);
        // Whatever is marked, the pieces are the text and none is empty.
        expect(parts.map((part) => part.text).join('')).toBe(text);
        if (text !== '') expect(parts.every((part) => part.text !== '')).toBe(true);
        return parts.filter((part) => part.match).map((part) => part.text);
    };
    const DIAERESIS = String.fromCodePoint(0x308);

    it('splits text into segments without building markup', () => {
        expect(splitMatches('abcd', 'ab abc')).toEqual([
            { text: 'abc', match: true },
            { text: 'd', match: false },
        ]);
        expect(splitMatches('a<i>b', '<i>')).toEqual([
            { text: 'a', match: false },
            { text: '<i>', match: true },
            { text: 'b', match: false },
        ]);
        expect(splitMatches('plain', '')).toEqual([{ text: 'plain', match: false }]);
        expect(splitMatches('', 'a')).toEqual([{ text: '', match: false }]);
    });

    it('marks across accents in both directions and keeps the spelling', () => {
        expect(marked('Jonas Müller', 'muller')).toEqual(['Müller']);
        expect(marked('Jonas Muller', 'müller')).toEqual(['Muller']);
        expect(marked('Café Süd', 'cafe sud')).toEqual(['Café', 'Süd']);
    });

    it('marks a letter with the combining marks written after it', () => {
        expect(marked(`Mu${DIAERESIS}ller`, 'mu')).toEqual([`Mu${DIAERESIS}`]);
        expect(marked(`Mu${DIAERESIS}ller`, 'müller')).toEqual([`Mu${DIAERESIS}ller`]);
        expect(marked('Müller', DIAERESIS)).toEqual([]);
    });

    it('marks a character that folds to two as a whole', () => {
        expect(marked('Hauptstraße 4', 'strasse')).toEqual(['straße']);
        expect(marked('Straße', 'stras')).toEqual(['Straß']);
        expect(marked('aß', 's')).toEqual(['ß']);
        expect(marked('aße', 'se')).toEqual(['ße']);
    });

    it('takes both lower-case sigmas for one letter', () => {
        expect(marked('ΟΔΟΣ', 'οδος')).toEqual(['ΟΔΟΣ']);
        expect(marked('οδος', 'ΟΔΟΣ')).toEqual(['οδος']);
    });

    it('keeps its place after a character of two units', () => {
        expect(marked('\u{1F6B2} Müller', 'mull')).toEqual(['Müll']);
        expect(marked('x \u{1F6B2}y', '\u{1F6B2}')).toEqual(['\u{1F6B2}']);
    });

    it('prefers the start of a word, and marks inside one only without it', () => {
        expect(marked('Hartmann, Anna', 'an')).toEqual(['An']);
        expect(marked('Hartmann', 'an')).toEqual(['an']);
        expect(marked('Anna and Anton', 'an')).toEqual(['An', 'an', 'An']);
        expect(marked('Rim-brake pads', 'brake')).toEqual(['brake']);
        expect(marked('Übermut', 'mut')).toEqual(['mut']);
    });

    it('decides the place for each term on its own', () => {
        expect(marked('Hartmann Anna', 'an mann')).toEqual(['mann', 'An']);
    });

    it('takes a term that begins with a sign wherever it stands', () => {
        expect(marked('Job#1042 #1043', '#104')).toEqual(['#104', '#104']);
    });

    it('takes any place in a script written without spaces', () => {
        expect(marked('東京都東京', '東京')).toEqual(['東京', '東京']);
        expect(marked('Team東京 東京', '東京')).toEqual(['東京', '東京']);
        expect(marked('バイクサーバー', 'バ')).toEqual(['バ', 'バ']);
        expect(marked('ラス ガラス'.normalize('NFD'), 'ラス')).toEqual(['ラス', 'ラス']);
    });

    it('starts a word after a sign that carries a mark', () => {
        expect(marked('\u2764\uFE0FAnna, Anna', 'anna')).toEqual(['Anna', 'Anna']);
    });

    it('takes the characters of a pattern as they are', () => {
        expect(marked('x (a+ y', '(a+')).toEqual(['(a+']);
        expect(marked('a.b', '.')).toEqual(['.']);
    });
});
