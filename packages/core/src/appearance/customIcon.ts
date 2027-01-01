import { ICONS } from './iconCatalogue';
import type { IconEntry } from './iconCatalogue';

/**
 * The most code points one typed symbol may hold. One grapheme can be stretched without end (a
 * letter under fifty combining marks is still one), and the longest emoji in use, a kiss with two
 * skin tones, holds ten; sixteen leaves room for a sequence that does not exist yet.
 */
const MAX_CODE_POINTS = 16;

const PICTOGRAPHIC = /^[\p{Extended_Pictographic}\p{Emoji_Presentation}]/u;
const LONE_PART = /^[\p{Regional_Indicator}\p{Emoji_Modifier}]/u;
const FLAG = /^\p{Regional_Indicator}{2}$/u;
const KEYCAP = /^[0-9#*]️?⃣$/u;
const EMOJI_PRESENTATION = /^\p{Emoji_Presentation}$/u;
const TEXT_SELECTOR = '︎';
const EMOJI_SELECTOR = '️';

const bare = (symbol: string) => symbol.replace(/[︎️]/g, '');

/**
 * Whether `text`, trimmed, is exactly one emoji: one grapheme cluster (by `Intl.Segmenter`) whose
 * FIRST code point is pictographic or drawn as an emoji by default, a flag (two regional
 * indicators) or a keycap (`1️⃣`, `#️⃣`). Skin tones, ZWJ sequences and tag flags are one
 * grapheme and count. A letter, a digit or a punctuation mark counts not even with a skin tone or
 * an emoji after it in the same cluster (`a🏽`), and neither does a lone regional indicator, a
 * lone skin tone, two emoji or the empty string. A cluster that asks for text presentation
 * (U+FE0E, `©︎`) does not count. A symbol with an emoji form and a text default (`©`, `™`, `❤`)
 * counts, because it is pictographic; `customIconSymbol` stores it in its emoji form. Where the
 * runtime has no `Intl.Segmenter` nothing counts.
 */
export function isSingleEmoji(text: string): boolean {
    const value = text.trim();
    if (value === '' || [...value].length > MAX_CODE_POINTS || value.includes(TEXT_SELECTOR)) {
        return false;
    }
    if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') {
        return false;
    }
    const segments = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)];
    if (segments.length !== 1) {
        return false;
    }
    if (FLAG.test(value) || KEYCAP.test(value)) {
        return true;
    }
    // Judged by the base alone, so an unassigned pictographic code point and any combining marks
    // after it, up to the cap, are accepted.
    return PICTOGRAPHIC.test(value) && !LONE_PART.test(value);
}

/** What a search text offers as a symbol of its own: see `customIconSymbol`. */
export interface CustomIconSymbol {
    /**
     * The symbol to store: the set's own spelling where the set holds it, else the text trimmed,
     * in its emoji form.
     */
    symbol: string;
    /** The set's entry for it, where the set holds it. */
    entry?: IconEntry;
}

/**
 * The symbol a search text names, for a picker that lets its user choose a symbol outside the
 * set: `null` unless the text is one emoji (`isSingleEmoji`). A lone symbol with a text default
 * (`❤`, `©`) comes back with U+FE0F after it, so it is stored as the emoji and `❤` and `❤️`
 * store the same value. Where the set (`icons`, the built-in catalogue by default) already holds
 * it, compared with the emoji variation selectors (U+FE0E, U+FE0F) removed on both sides, the
 * set's entry comes back with its own spelling, so the picker shows that entry rather than
 * offering the symbol a second time and stores the spelling its entry's name is found by.
 */
export function customIconSymbol(
    query: string,
    icons: readonly IconEntry[] = ICONS,
): CustomIconSymbol | null {
    if (!isSingleEmoji(query)) {
        return null;
    }
    const value = query.trim();
    const entry = icons.find((held) => bare(held.symbol) === bare(value));
    if (entry) {
        return { symbol: entry.symbol, entry };
    }
    const single = [...value].length === 1;
    return {
        symbol: single && !EMOJI_PRESENTATION.test(value) ? value + EMOJI_SELECTOR : value,
    };
}
