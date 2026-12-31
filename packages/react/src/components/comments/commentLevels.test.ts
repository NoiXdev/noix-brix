import { describe, expect, it } from 'vitest';
import { toneClasses, type Tone } from '../badge';
import {
    levelByKey,
    levelOptions,
    levelTone,
    narrowestLevel,
    toneBadge,
    toneInk,
    type CommentLevel,
} from './commentLevels';

// Placeholder vocabulary, never a consuming tenant's. The family knows none of these keys.
const LEVELS: CommentLevel[] = [
    { key: 'private', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'public', label: 'Everyone involved', reach: 2, external: true },
];

describe('narrowestLevel', () => {
    // Fails if: the tie is broken by key or by label instead of by declaration order, which is
    // what would make a rename move a composer's default level.
    it('takes the earliest declared level when two share the narrowest reach', () => {
        // Both orders, because one order cannot tell declaration order from key order: with
        // `zeta` first, a tie-break by DESCENDING key gives the same answer. An earlier form of
        // this case had only that order and could not fail for what its name claims.
        const zetaFirst: CommentLevel[] = [
            { key: 'zeta', label: 'Z', reach: 0 },
            { key: 'alpha', label: 'A', reach: 0 },
            { key: 'wide', label: 'W', reach: 5 },
        ];
        const alphaFirst: CommentLevel[] = [zetaFirst[1]!, zetaFirst[0]!, zetaFirst[2]!];

        expect(narrowestLevel(zetaFirst)?.key).toBe('zeta');
        expect(narrowestLevel(alphaFirst)?.key).toBe('alpha');
    });

    // Fails if: the lowest reach stops being the answer — a list declared widest-first.
    it('reads the reach rather than the position', () => {
        const widestFirst: CommentLevel[] = [
            { key: 'wide', label: 'W', reach: 9 },
            { key: 'narrow', label: 'N', reach: 1 },
        ];

        expect(narrowestLevel(widestFirst)?.key).toBe('narrow');
    });

    // Fails if: an empty list throws instead of answering "there is no level".
    it('has no narrowest level in an empty list', () => {
        expect(narrowestLevel([])).toBeUndefined();
    });
});

describe('levelByKey', () => {
    // Fails if: a key the consumer no longer declares starts resolving to something.
    it('finds a declared level and nothing else', () => {
        expect(levelByKey(LEVELS, 'shared')?.label).toBe('Shared inside');
        expect(levelByKey(LEVELS, 'gone')).toBeUndefined();
        expect(levelByKey(LEVELS, undefined)).toBeUndefined();
        expect(levelByKey(LEVELS, null)).toBeUndefined();
        expect(levelByKey([], 'private')).toBeUndefined();
    });
});

describe('levelTone', () => {
    // Fails if: the fallback tone starts reading `external` instead of position in reach order.
    it('picks a fallback tone by position in reach order and not from the external flag', () => {
        expect(LEVELS.map((level) => levelTone(LEVELS, level))).toEqual([
            'purple',
            'blue',
            'green',
        ]);

        // The same three reaches with `external` moved to the narrowest draw the same three tones.
        const moved: CommentLevel[] = [
            { ...LEVELS[0]!, external: true },
            LEVELS[1]!,
            { ...LEVELS[2]!, external: false },
        ];

        expect(moved.map((level) => levelTone(moved, level))).toEqual(['purple', 'blue', 'green']);
    });

    // Fails if: a declared tone stops winning, which is the consumer's one hold on the colour.
    it('lets a declared tone win over the position fallback', () => {
        expect(levelTone(LEVELS, { ...LEVELS[0]!, tone: 'red' })).toBe('red');
    });

    // Fails if: a single level is treated as the widest. It is the narrowest; nothing is wider.
    it('calls a single level the narrowest', () => {
        expect(levelTone([LEVELS[2]!], LEVELS[2]!)).toBe('purple');
    });

    // Fails if: everything between the ends stops being one tone — four levels, two in the middle.
    it('gives every level between the ends the middle tone', () => {
        const four: CommentLevel[] = [
            { key: 'a', label: 'A', reach: 0 },
            { key: 'b', label: 'B', reach: 1 },
            { key: 'c', label: 'C', reach: 2 },
            { key: 'd', label: 'D', reach: 3 },
        ];

        expect(four.map((level) => levelTone(four, level))).toEqual([
            'purple',
            'blue',
            'blue',
            'green',
        ]);
    });

    // Fails if: the ends are read off declaration order rather than off reach.
    it('finds the ends by reach even when the list is declared out of order', () => {
        const shuffled: CommentLevel[] = [LEVELS[1]!, LEVELS[2]!, LEVELS[0]!];

        expect(shuffled.map((level) => levelTone(shuffled, level))).toEqual([
            'blue',
            'green',
            'purple',
        ]);
    });
});

describe('toneInk', () => {
    // Fails if: a tone is added to badge/index.ts and a level edge silently draws no colour.
    it('finds a text utility for every tone the badge map holds', () => {
        for (const tone of Object.keys(toneClasses) as Tone[]) {
            const ink = toneInk(tone);

            expect(ink, `no ink for ${tone}`).toMatch(/(^|\s)(dark:)?text-/);
            expect(ink, `a background leaked into the ink for ${tone}`).not.toMatch(
                /(^|\s)(dark:)?bg-/,
            );
        }
    });

    // Fails if: the ink stops being READ OFF the shipped map — a hand-copied map inside toneInk
    // passes a test that pins the palette's values, and a palette change reddens it for the
    // wrong reason. So this derives the expectation from the map rather than restating it: every
    // token comes from that tone's own class string, and every text token of it is kept.
    it('returns exactly the text tokens of the tone’s own class string', () => {
        for (const tone of Object.keys(toneClasses) as Tone[]) {
            const source = toneClasses[tone].split(/\s+/);
            const isText = (token: string) =>
                token.slice(token.lastIndexOf(':') + 1).startsWith('text-');

            expect(toneInk(tone).split(/\s+/), tone).toEqual(source.filter(isText));
        }
    });

    // Fails if: a tone's dark-mode ink is dropped, which would leave an edge in the light ink on
    // a dark ground — the measurement mistake the design record's own section 7 records.
    it('keeps a tone’s dark-mode ink beside its light one', () => {
        expect(
            toneInk('purple')
                .split(/\s+/)
                .filter((one) => one.startsWith('dark:')),
        ).toHaveLength(1);
    });
});

describe('the semantic tones', () => {
    // Fails if: a semantic tone reads its ink from the hues, where it has none, or if the ink
    // stops being the one the badge beside the edge draws.
    it.each([
        ['info', 'text-info-on-wash'],
        ['success', 'text-success-on-wash'],
        ['warning', 'text-warning-on-wash'],
        ['danger', 'text-destructive-on-wash'],
    ] as const)('inks %s in the role of the theme', (tone, ink) => {
        expect(toneInk(tone)).toBe(ink);
        expect(toneBadge(tone)).toEqual({ tone });
        expect(levelTone(LEVELS, { ...LEVELS[0]!, tone })).toBe(tone);
    });

    // Fails if: `neutral`, a name both of the badge's maps hold, moves to the semantic one, which
    // would redraw every role pill that says it today.
    it('keeps neutral, and every hue, a hue', () => {
        expect(toneInk('neutral')).toBe('text-muted-foreground');
        expect(toneBadge('neutral')).toEqual({ hue: 'neutral' });
        expect(toneBadge('orange')).toEqual({ hue: 'orange' });
        expect(toneBadge(undefined)).toEqual({ hue: undefined });
    });
});

describe('levelOptions', () => {
    // Fails if: a wider level stops being disabled — the escalation guard itself.
    it('disables every level wider than the ceiling', () => {
        expect(
            levelOptions(LEVELS, 1).map((option) => [option.value, option.disabled === true]),
        ).toEqual([
            ['private', false],
            ['shared', false],
            ['public', true],
        ]);
    });

    // Fails if: no ceiling starts disabling something.
    it('enables everything when there is no ceiling', () => {
        expect(levelOptions(LEVELS).every((option) => option.disabled !== true)).toBe(true);
    });

    // Fails if: an unknown ceiling starts meaning "no ceiling", which is the silent escalation
    // the guard exists to stop.
    it('keeps only the narrowest level when the ceiling is unknown', () => {
        expect(levelOptions(LEVELS, null).map((option) => option.disabled === true)).toEqual([
            false,
            true,
            true,
        ]);
    });

    // Fails if: the options stop carrying the consumer's own words, or start reordering them.
    it('carries the consumer’s keys and labels through in declaration order', () => {
        expect(levelOptions(LEVELS)).toEqual([
            { value: 'private', label: 'My team only', disabled: false },
            { value: 'shared', label: 'Shared inside', disabled: false },
            { value: 'public', label: 'Everyone involved', disabled: false },
        ]);
    });

    // Fails if: a ceiling of 0 is read as falsy and treated as "no ceiling". That is the guard
    // failing for a reply to a comment at the narrowest level, which is the commonest reply
    // there is, and `ceiling && level.reach > ceiling` is the one-character way to cause it.
    it('treats a ceiling of zero as a ceiling', () => {
        expect(levelOptions(LEVELS, 0).map((option) => option.disabled === true)).toEqual([
            false,
            true,
            true,
        ]);
    });

    // Fails if: a negative reach stops being compared as a number.
    it('compares a negative reach as a number', () => {
        const below: CommentLevel[] = [
            { key: 'under', label: 'U', reach: -1 },
            { key: 'zero', label: 'Z', reach: 0 },
        ];

        expect(levelOptions(below, -1).map((option) => option.disabled === true)).toEqual([
            false,
            true,
        ]);
    });

    // Fails if: an unknown ceiling over tied narrowest levels enables both of them. Only the one
    // `narrowestLevel` names may stay, or the default and the enabled set disagree.
    it('keeps exactly one level when the ceiling is unknown and two share the lowest reach', () => {
        const tied: CommentLevel[] = [
            { key: 'zeta', label: 'Z', reach: 0 },
            { key: 'alpha', label: 'A', reach: 0 },
        ];

        expect(levelOptions(tied, null).map((option) => option.disabled === true)).toEqual([
            false,
            true,
        ]);
    });
});
