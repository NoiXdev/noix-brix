import * as tone from '@noix-dev/brix-tokens/tone';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    colourToneStyle,
    isColourTone,
    isDerivedTone,
    isPairShaped,
    resetToneColourForTests,
    resolveColourTone,
} from './toneColour';

vi.mock('@noix-dev/brix-tokens/tone', { spy: true });

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    resetToneColourForTests();
    vi.mocked(tone.toneFromColour).mockClear();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
    warn.mockRestore();
});

describe('toneColour', () => {
    it('caches a colour: one derivation per value', () => {
        const first = resolveColourTone({ colour: '#f97316' }, 'Badge');
        const second = resolveColourTone({ colour: '#f97316' }, 'Chip');
        expect(second).toBe(first);
        expect(tone.toneFromColour).toHaveBeenCalledTimes(1);
        // A refusal is kept too, and said once per family.
        resolveColourTone({ colour: 'tomato' }, 'Badge');
        resolveColourTone({ colour: 'tomato' }, 'Badge');
        resolveColourTone({ colour: 'tomato' }, 'Chip');
        expect(tone.toneFromColour).toHaveBeenCalledTimes(2);
        expect(warn).toHaveBeenCalledTimes(2);
    });

    it('drops the oldest entry past 256', () => {
        const colour = (index: number): string => `#${index.toString(16).padStart(6, '0')}`;
        for (let index = 0; index < 257; index++) {
            resolveColourTone({ colour: colour(index) }, 'Badge');
        }
        expect(tone.toneFromColour).toHaveBeenCalledTimes(257);
        resolveColourTone({ colour: colour(256) }, 'Badge');
        resolveColourTone({ colour: colour(1) }, 'Badge');
        expect(tone.toneFromColour).toHaveBeenCalledTimes(257);
        resolveColourTone({ colour: colour(0) }, 'Badge');
        expect(tone.toneFromColour).toHaveBeenCalledTimes(258);
    });

    it('tells a derived tone from a pair and a colour', () => {
        const derived = tone.toneFromColour('#f97316');
        expect(isDerivedTone(derived)).toBe(true);
        expect(isDerivedTone({ colour: '#f97316' })).toBe(false);
        expect(isDerivedTone({ wash: '--a', ink: '--b' })).toBe(false);
        expect(isDerivedTone({ light: {}, dark: null })).toBe(false);
        expect(isPairShaped({ wash: '--a', ink: '--b' })).toBe(true);
        expect(isPairShaped({ colour: '#f97316', ink: '--b' })).toBe(true);
        expect(isPairShaped({ colour: '#f97316' })).toBe(false);
        expect(isColourTone({ colour: '#f97316' })).toBe(true);
        expect(isColourTone({ wash: '--a', ink: '--b' })).toBe(false);
        // A derived tone carries a colour too: it is read first, and drawn as given.
        expect(isColourTone(derived)).toBe(true);
        expect(resolveColourTone(derived, 'Badge')).toBe(derived);
        expect(tone.toneFromColour).toHaveBeenCalledTimes(1);
    });

    it('writes the five properties', () => {
        expect(
            colourToneStyle({
                colour: '#fde68a',
                wash: '#fde68a',
                light: { ink: '#826d00', mark: '#a18b2b' },
                dark: { ink: '#fde68a', mark: '#fde68a' },
            }),
        ).toEqual({
            '--brix-tone-wash': '#fde68a',
            '--brix-tone-ink': '#826d00',
            '--brix-tone-ink-dark': '#fde68a',
            '--brix-tone-mark': '#a18b2b',
            '--brix-tone-mark-dark': '#fde68a',
        });
    });

    it('never throws while resolving, whatever is thrown below it', () => {
        vi.mocked(tone.toneFromColour).mockImplementationOnce(() => {
            throw new TypeError('not a colour error');
        });
        expect(resolveColourTone({ colour: '#123456' }, 'Badge')).toBeNull();
        expect(warn).toHaveBeenCalledTimes(1);
        expect(resolveColourTone({ colour: 5 as unknown as string }, 'Badge')).toBeNull();
    });
});
