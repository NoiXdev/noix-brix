import { afterEach, describe, expect, test, vi } from 'vitest';
import {
    STORAGE_PREFIX,
    accents,
    applyAccent,
    initAccent,
    storageKeys,
    subscribeAccent,
} from './appearance';

const root = () => document.documentElement;

afterEach(() => {
    delete root().dataset.brixAccent;
    window.localStorage.clear();
});

describe('the storage keys', () => {
    // CLAUDE.md, invariant 6: the function names read backwards, so the keys are named here
    // once, by what they hold, and nothing in this application spells one by hand.
    test('are the four `initAppearance` reads, under the prefix the entry point passes it', () => {
        expect(STORAGE_PREFIX).toBe('brix');
        expect(storageKeys).toEqual({
            theme: 'brix.theme',
            mode: 'brix.mode',
            tableDensity: 'brix.tableDensity',
            pageDensity: 'brix.pageDensity',
            accent: 'brix.accent',
        });
    });
});

describe('the accent set', () => {
    test('offers the three sets the themes bind, and none', () => {
        expect(accents).toEqual(['none', 'teal', 'amber', 'indigo']);
    });

    test('writes a set onto the document root, and `none` leaves no attribute at all', () => {
        applyAccent('amber');
        expect(root().getAttribute('data-brix-accent')).toBe('amber');

        applyAccent('none');
        // The same rule as density `normal` (invariant 5): no rule keys on `none`, so it is
        // the attribute's absence, never its value.
        expect(root().hasAttribute('data-brix-accent')).toBe(false);
    });

    test('is remembered under its key, and restored from it', () => {
        applyAccent('indigo');
        expect(window.localStorage.getItem('brix.accent')).toBe('indigo');
        delete root().dataset.brixAccent;

        initAccent();
        expect(root().dataset.brixAccent).toBe('indigo');
    });

    test('restores nothing from a stored value that is not a set', () => {
        window.localStorage.setItem('brix.accent', 'banana');
        initAccent();
        expect(root().hasAttribute('data-brix-accent')).toBe(false);
    });

    test('tells a subscriber after the change, and stops when asked', () => {
        const seen: (string | undefined)[] = [];
        const stop = subscribeAccent(() => seen.push(root().dataset.brixAccent));
        applyAccent('teal');
        stop();
        applyAccent('amber');
        expect(seen).toEqual(['teal']);
    });

    test('still applies where the store refuses', () => {
        vi.stubGlobal('localStorage', {
            getItem: () => {
                throw new Error('blocked');
            },
            setItem: () => {
                throw new Error('blocked');
            },
        });
        applyAccent('teal');
        expect(root().dataset.brixAccent).toBe('teal');
        vi.unstubAllGlobals();
    });
});
