import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accentGrounds } from '../src/accentGrounds';
import contract from '../src/contract.json';
import { rawDeclarations, resolveDeclaration } from '../src/css';

/**
 * `accentGrounds` holds the shipped themes' grounds as typed-in values, so that an accent can be
 * measured without reading a stylesheet at run time. These cases are what hold the typed values to
 * the theme files: every one is read back from its theme under its mode's selector.
 */

const DERIVED = new Set([
    '--primary',
    '--primary-foreground',
    '--primary-on-wash',
    '--ring',
    '--accent-base',
    '--accent-tint',
    '--sidebar-primary',
    '--sidebar-primary-foreground',
    '--brand',
    '--brand-light',
    '--brand-dark',
    '--brand-deep',
]);
const GROUNDS = ['--background', '--card', '--popover'];

interface Entry {
    [key: string]: unknown;
}

/** Every role an entry names, in any mode. */
function named(entry: Entry, keys: string[]): string[] {
    return keys
        .map((key) => entry[key])
        .filter((value): value is string => typeof value === 'string');
}

/** The non-derived roles the entries naming a derived role name, apart from the three grounds. */
function namedRoles(): Set<string> {
    const roles = new Set<string>();
    const take = (tokens: string[]): void => {
        if (tokens.some((token) => DERIVED.has(token))) {
            for (const token of tokens) {
                if (!DERIVED.has(token) && !GROUNDS.includes(token)) roles.add(token);
            }
        }
    };
    for (const pair of contract.pairs as Entry[]) take(named(pair, ['text', 'on', 'over']));
    for (const indicator of contract.indicators as Entry[]) {
        take(named(indicator, ['ink', 'against', 'over']));
    }
    return roles;
}

const SELECTORS = {
    light: (theme: string) => [`[data-brix-theme='${theme}']`],
    dark: (theme: string) => [
        `.dark [data-brix-theme='${theme}']`,
        `[data-brix-theme='${theme}'].dark`,
    ],
};

const optional = new Set(contract.optionalRoles.map((role) => role.token));

describe('accentGrounds', () => {
    for (const theme of ['kingfisher', 'graphite', 'noix']) {
        const css = readFileSync(
            resolve(import.meta.dirname, `../src/themes/${theme}.css`),
            'utf8',
        );
        for (const mode of ['light', 'dark'] as const) {
            it(`holds ${theme}'s ${mode} grounds as the theme file resolves them`, () => {
                const grounds = accentGrounds(theme)![mode];
                for (const selector of SELECTORS[mode](theme)) {
                    const raw = rawDeclarations(css, selector);
                    const read = (token: string): string =>
                        resolveDeclaration(raw, token, selector);
                    expect(grounds.background, selector).toBe(read('--background'));
                    expect(grounds.card, selector).toBe(read('--card'));
                    expect(grounds.popover, selector).toBe(read('--popover'));
                    // An optional role the theme leaves unbound is not a ground: under an accent
                    // it reads as its fallback, which is a derived role.
                    const expected = [...namedRoles()].filter(
                        (token) => !optional.has(token) || raw[token] !== undefined,
                    );
                    expect(Object.keys(grounds.roles ?? {}).sort()).toEqual(expected.sort());
                    for (const token of expected) {
                        expect(grounds.roles![token], `${token} under ${selector}`).toBe(
                            read(token),
                        );
                    }
                }
            });
        }
    }

    it('knows no other theme', () => {
        expect(accentGrounds('a-theme-of-ones-own')).toBeUndefined();
        expect(accentGrounds('')).toBeUndefined();
        expect(accentGrounds('constructor')).toBeUndefined();
        expect(accentGrounds('toString')).toBeUndefined();
    });
});
