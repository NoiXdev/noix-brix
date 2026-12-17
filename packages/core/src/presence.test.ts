import { describe, expect, it } from 'vitest';
import { PRESENCE_LABELS } from './labels/presence';
import {
    PRESENCES,
    PRESENCE_WORD_KEYS,
    avatarGroupNames,
    avatarGroupSplit,
    avatarGroupSummaryText,
    firstNameOf,
    initialsOf,
    isPresence,
    normalizePresence,
    presenceTone,
} from './presence';

describe('presence', () => {
    it('lists the seven states in legend order', () => {
        expect(PRESENCES).toEqual([
            'available',
            'busy',
            'meeting',
            'away',
            'do-not-disturb',
            'unknown',
            'hidden',
        ]);
    });

    it('draws each state in a state role, the three busy ones in danger, and hidden in none', () => {
        expect(PRESENCES.map((presence) => presenceTone(presence))).toEqual([
            'success',
            'danger',
            'danger',
            'warning',
            'danger',
            'neutral',
            null,
        ]);
    });

    it('names a label key for every state, and each key is a presence label', () => {
        for (const presence of PRESENCES) {
            expect(Object.hasOwn(PRESENCE_LABELS, PRESENCE_WORD_KEYS[presence]), presence).toBe(
                true,
            );
        }
        expect(PRESENCE_LABELS[PRESENCE_WORD_KEYS.meeting]).toBe('In a meeting');
        expect(PRESENCE_LABELS[PRESENCE_WORD_KEYS.hidden]).toBe('Status hidden');
    });

    it('knows its own states and nothing else', () => {
        expect(PRESENCES.every(isPresence)).toBe(true);
        expect(isPresence('offline')).toBe(false);
        expect(isPresence(undefined)).toBe(false);
        expect(isPresence('toString')).toBe(false);
    });

    it('draws an unknown value as unknown, never as hidden, and no value as none', () => {
        expect(normalizePresence(undefined)).toBeUndefined();
        expect(normalizePresence(null)).toBeUndefined();
        expect(normalizePresence('away')).toBe('away');
        expect(normalizePresence('hidden')).toBe('hidden');
        expect(normalizePresence('offline')).toBe('unknown');
        expect(normalizePresence(7)).toBe('unknown');
    });
});

describe('initialsOf', () => {
    it('takes the first letter of the first two words, upper-cased', () => {
        expect(initialsOf('Nadia Kraus')).toBe('NK');
        expect(initialsOf('finn oduya')).toBe('FO');
        expect(initialsOf('Mira Albrecht-Vasconcelos')).toBe('MA');
        expect(initialsOf('Teo van der Lindqvist')).toBe('TV');
    });

    it('takes one letter from a name of one word', () => {
        expect(initialsOf('Rike')).toBe('R');
    });

    it('gives no initials for an empty or blank name', () => {
        expect(initialsOf('')).toBe('');
        expect(initialsOf('   ')).toBe('');
    });

    it('splits on any white space and ignores the white space round the name', () => {
        expect(initialsOf('  Nadia\t\nKraus  ')).toBe('NK');
    });

    it('keeps a letter outside Latin, and one outside the Basic Multilingual Plane, whole', () => {
        expect(initialsOf('Ølga Ñúñez')).toBe('ØÑ');
        expect(initialsOf('Йоханна Штайн')).toBe('ЙШ');
        expect(initialsOf('王 小明')).toBe('王小');
        expect(initialsOf('𝒜da 😀')).toBe('𝒜😀');
    });

    it('keeps only the base of a letter written with a combining mark', () => {
        // The rule takes the first code point, as the user menu always has.
        expect(initialsOf('Élise Kraus')).toBe('EK');
    });
});

describe('firstNameOf', () => {
    it('takes the first word', () => {
        expect(firstNameOf('Nadia Kraus')).toBe('Nadia');
        expect(firstNameOf('  Finn   Oduya ')).toBe('Finn');
        expect(firstNameOf('Rike')).toBe('Rike');
    });

    it('gives an empty string for a blank name', () => {
        expect(firstNameOf('')).toBe('');
        expect(firstNameOf('  ')).toBe('');
    });
});

describe('avatarGroupSplit', () => {
    it('draws every face up to max + 1 people', () => {
        expect(avatarGroupSplit(0)).toEqual({ faces: 0, more: 0 });
        expect(avatarGroupSplit(1)).toEqual({ faces: 1, more: 0 });
        expect(avatarGroupSplit(3)).toEqual({ faces: 3, more: 0 });
        expect(avatarGroupSplit(4)).toEqual({ faces: 4, more: 0 });
    });

    it('draws max faces and a counter of the rest above that', () => {
        expect(avatarGroupSplit(5)).toEqual({ faces: 3, more: 2 });
        expect(avatarGroupSplit(50)).toEqual({ faces: 3, more: 47 });
        expect(avatarGroupSplit(6, 2)).toEqual({ faces: 2, more: 4 });
    });

    it('takes max as a whole number of at least one, and the default for a non-number', () => {
        expect(avatarGroupSplit(5, 0)).toEqual({ faces: 1, more: 4 });
        expect(avatarGroupSplit(2, 0)).toEqual({ faces: 2, more: 0 });
        expect(avatarGroupSplit(9, 2.7)).toEqual({ faces: 2, more: 7 });
        expect(avatarGroupSplit(9, Number.NaN)).toEqual({ faces: 3, more: 6 });
        expect(avatarGroupSplit(-2)).toEqual({ faces: 0, more: 0 });
    });
});

describe('avatarGroupNames', () => {
    it('joins every trimmed name with a comma, leaving blank ones out', () => {
        expect(avatarGroupNames(['Nadia Kraus', ' Finn Oduya ', '', 'Rike Steinbach'])).toBe(
            'Nadia Kraus, Finn Oduya, Rike Steinbach',
        );
        expect(avatarGroupNames([])).toBe('');
    });
});

describe('avatarGroupSummaryText', () => {
    const template = PRESENCE_LABELS.avatarGroupSummary;

    it('names the shown first names and counts the rest', () => {
        expect(avatarGroupSummaryText(['Nadia Kraus', 'Finn Oduya'], 4, template)).toBe(
            'Nadia, Finn and 4 more',
        );
        expect(avatarGroupSummaryText(['Nadia Kraus'], 1, template)).toBe('Nadia and 1 more');
    });

    it('is the first names alone when nobody is counted', () => {
        expect(avatarGroupSummaryText(['Nadia Kraus', 'Finn Oduya'], 0, template)).toBe(
            'Nadia, Finn',
        );
        expect(avatarGroupSummaryText([], 0, template)).toBe('');
    });

    it("fills the caller's template", () => {
        expect(avatarGroupSummaryText(['Nadia Kraus'], 3, '{names} und weitere: {count}')).toBe(
            'Nadia und weitere: 3',
        );
    });
});
