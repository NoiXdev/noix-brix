import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accentRoles } from '../src/accent';
import { accentGrounds } from '../src/accentGrounds';
import contract from '../src/contract.json';
import { rawDeclarations, resolveDeclaration } from '../src/css';

/**
 * `accentGrounds` holds the shipped themes' grounds as typed-in values, so that an accent can be
 * measured without reading a stylesheet at run time. These cases are what hold the typed values to
 * the theme files: every one is read back from its theme under its mode's selector.
 */

/** The derived roles, as `accentRoles` returns them, so this suite follows the derivation. */
const DERIVED = new Set(
    Object.keys(
        accentRoles('#0d4f4f', {
            mode: 'light',
            background: '#ffffff',
            card: '#ffffff',
            popover: '#ffffff',
        }).roles,
    ),
);
const GROUNDS = ['--background', '--card', '--popover'];

interface Entry {
    modes?: Record<string, Record<string, unknown> | null>;
    [key: string]: unknown;
}

/** Every role an entry names in a mode, its `modes` override applied; none if not drawn there. */
function named(entry: Entry, keys: string[], mode: 'light' | 'dark'): string[] {
    const override = entry.modes?.[mode];
    if (override === null) return [];
    const drawn: Record<string, unknown> = { ...entry, ...(override ?? {}) };
    return keys
        .map((key) => drawn[key])
        .filter((value): value is string => typeof value === 'string');
}

/**
 * The non-derived roles the entries naming a derived role name, apart from the three grounds,
 * over both modes. One table of roles serves both modes of a theme: a role named in one mode
 * only is given in both, where it is harmless.
 */
function namedRoles(): Set<string> {
    const roles = new Set<string>();
    const take = (tokens: string[]): void => {
        if (tokens.some((token) => DERIVED.has(token))) {
            for (const token of tokens) {
                if (!DERIVED.has(token) && !GROUNDS.includes(token)) roles.add(token);
            }
        }
    };
    for (const mode of ['light', 'dark'] as const) {
        for (const pair of contract.pairs as Entry[]) {
            take(named(pair, ['text', 'on', 'over'], mode));
        }
        for (const indicator of contract.indicators as Entry[]) {
            take(named(indicator, ['ink', 'against', 'over'], mode));
        }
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

/**
 * Roles the grounds give that no entry naming a derived role reads, pinned by name. Returned in
 * earlier releases, so kept for compatibility; no derived-role entry reads them.
 */
const KEPT_FOR_COMPATIBILITY = ['--brand-alt', '--brand-alt-light'];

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
                    const expected = [
                        ...[...namedRoles()].filter(
                            (token) => !optional.has(token) || raw[token] !== undefined,
                        ),
                        ...KEPT_FOR_COMPATIBILITY,
                    ];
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

    it('keeps the compatibility roles only while no derived-role entry reads them', () => {
        const named = namedRoles();
        expect(KEPT_FOR_COMPATIBILITY.filter((token) => named.has(token))).toEqual([]);
    });

    it('knows no other theme', () => {
        expect(accentGrounds('a-theme-of-ones-own')).toBeUndefined();
        expect(accentGrounds('')).toBeUndefined();
        expect(accentGrounds('constructor')).toBeUndefined();
        expect(accentGrounds('toString')).toBeUndefined();
    });
});
