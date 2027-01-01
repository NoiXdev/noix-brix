import { describe, expect, it } from 'vitest';
import { isSingleEmoji, customIconSymbol } from './customIcon';
import { ICONS } from './iconCatalogue';
import type { IconEntry } from './iconCatalogue';

describe('isSingleEmoji', () => {
    it.each([
        ['a plain emoji', '🦄'],
        ['an emoji with a skin tone', '👍🏽'],
        ['a ZWJ sequence', '🧑‍🔧'],
        ['a family of four', '👨‍👩‍👧‍👦'],
        ['a kiss with two skin tones', '👩🏻‍❤️‍💋‍👨🏼'],
        ['a flag', '🇳🇱'],
        ['a tag flag', '🏴󠁧󠁢󠁳󠁣󠁴󠁿'],
        ['a keycap', '1️⃣'],
        ['a keycap without its selector', '#⃣'],
        ['a symbol with its emoji selector', '❤️'],
        ['a pictographic symbol with a text default', '©'],
        ['a trade mark sign', '™'],
        ['a heart without its selector', '❤'],
        ['an emoji with spaces round it', '  🚲 '],
    ])('accepts %s', (_, text) => {
        expect(isSingleEmoji(text)).toBe(true);
    });

    it.each([
        ['the empty string', ''],
        ['only spaces', '   '],
        ['a letter', 'a'],
        ['a word', 'bike'],
        ['a digit', '1'],
        ['a hash', '#'],
        ['a letter with an accent', 'é'],
        ['a CJK character', '漢'],
        ['two emoji', '🦄🦄'],
        ['an emoji and a letter', '🦄a'],
        ['two emoji with a space', '🦄 🚲'],
        ['a lone regional indicator pair split by a space', '🇳 🇱'],
        ['a letter with a skin tone', 'a🏽'],
        ['a digit with a skin tone', '1🏽'],
        ['a letter with an emoji joined to it', 'a\u200D🦄'],
        ['a lone regional indicator', '🇳'],
        ['a lone skin tone', '🏽'],
        ['a symbol asking for text presentation', '©\uFE0E'],
        ['an emoji asking for text presentation', '🦄\uFE0E'],
        ['an emoji under more combining marks than any symbol holds', `😀${'́'.repeat(20)}`],
    ])('rejects %s', (_, text) => {
        expect(isSingleEmoji(text)).toBe(false);
    });
});

describe('without Intl.Segmenter', () => {
    it('counts nothing', () => {
        const held = Intl.Segmenter;
        try {
            (Intl as { Segmenter?: unknown }).Segmenter = undefined;
            expect(isSingleEmoji('🦄')).toBe(false);
            expect(customIconSymbol('🦄')).toBeNull();
        } finally {
            (Intl as { Segmenter?: unknown }).Segmenter = held;
        }
    });
});

describe('customIconSymbol', () => {
    it('is null for text that is not one emoji', () => {
        expect(customIconSymbol('bike')).toBeNull();
        expect(customIconSymbol('')).toBeNull();
        expect(customIconSymbol('🦄🦄')).toBeNull();
    });

    it('offers a symbol the catalogue does not hold, trimmed, with no entry', () => {
        expect(ICONS.some((entry) => entry.symbol === '🦄')).toBe(false);
        expect(customIconSymbol(' 🦄 ')).toEqual({ symbol: '🦄' });
    });

    it('stores a lone symbol with a text default in its emoji form', () => {
        expect(customIconSymbol('©', [])).toEqual({ symbol: '©\uFE0F' });
        expect(customIconSymbol('™', [])).toEqual({ symbol: '™\uFE0F' });
        expect(customIconSymbol('❤', [])).toEqual(customIconSymbol('❤️', []));
        expect(customIconSymbol('❤', [])).toEqual({ symbol: '❤\uFE0F' });
        // An emoji drawn as one by default, and a sequence, are stored as they are typed.
        expect(customIconSymbol('🦄', [])).toEqual({ symbol: '🦄' });
        expect(customIconSymbol('🧑‍🔧', [])).toEqual({ symbol: '🧑‍🔧' });
    });

    it("returns the set's entry and spelling for a symbol it holds, variation selectors aside", () => {
        const icons: IconEntry[] = [
            { symbol: '🏋️', group: 'sport', keys: ['weights'], name: 'Weights' },
            { symbol: '🚲', group: 'sport', keys: ['bike'] },
        ];
        expect(customIconSymbol('🏋', icons)).toEqual({ symbol: '🏋️', entry: icons[0] });
        expect(customIconSymbol('🚲', icons)).toEqual({ symbol: '🚲', entry: icons[1] });
        expect(customIconSymbol('🦄', icons)).toEqual({ symbol: '🦄' });
    });

    it('looks in the built-in catalogue by default', () => {
        const held = ICONS[0]!;
        expect(customIconSymbol(held.symbol)).toEqual({ symbol: held.symbol, entry: held });
    });
});
