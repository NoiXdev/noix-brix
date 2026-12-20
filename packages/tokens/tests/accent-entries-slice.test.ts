import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { accentRoles } from '../src/accent';
import contract from '../src/contract.json';
import slice from '../src/accentEntries.json';

/**
 * `accentEntries.json` is the part of the contract the runtime accent reads, so that
 * `@noix-dev/brix-tokens/accent` does not carry the whole contract into a bundle (ADR 0044).
 * These cases derive the slice again from `contract.json` and from the roles the accent returns,
 * and fail when the file is behind either.
 */

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const REGENERATE = 'run `pnpm accent:entries` and commit packages/tokens/src/accentEntries.json';

type Entry = Record<string, unknown> & { modes?: Record<string, Record<string, string> | null> };

const derived = new Set(
    Object.keys(
        accentRoles('#336699', {
            mode: 'light',
            background: '#ffffff',
            card: '#ffffff',
            popover: '#ffffff',
        }).roles,
    ),
);
const fallbacks = new Map(contract.optionalRoles.map((role) => [role.token, role.fallback]));

function reaches(name: string): boolean {
    const seen = new Set<string>();
    while (!derived.has(name) && fallbacks.has(name) && !seen.has(name)) {
        seen.add(name);
        name = fallbacks.get(name)!;
    }
    return derived.has(name);
}

function expected(entries: Entry[], fields: string[]): Entry[] {
    return entries.flatMap((entry, index) => {
        const names: unknown[] = fields.map((field) => entry[field]);
        for (const override of Object.values(entry.modes ?? {})) {
            if (override !== null) {
                names.push(override.over, override.against);
            }
        }
        if (!names.some((name) => typeof name === 'string' && reaches(name))) {
            return [];
        }
        const kept = Object.fromEntries(
            Object.entries(entry).filter(([key]) => key !== 'why' && key !== 'recorded'),
        );
        return [{ index, ...kept }];
    });
}

describe('accentEntries.json', () => {
    it('holds the optional roles as the contract writes them', () => {
        expect(slice.optionalRoles, REGENERATE).toEqual(contract.optionalRoles);
    });

    it('holds every pair that names a derived role, and no other', () => {
        expect(slice.pairs, REGENERATE).toEqual(
            expected(contract.pairs as Entry[], ['text', 'on', 'over']),
        );
    });

    it('holds every indicator that names a derived role, and no other', () => {
        expect(slice.indicators, REGENERATE).toEqual(
            expected(contract.indicators as Entry[], ['ink', 'over', 'against']),
        );
    });

    it('is not empty, so the cases above cannot pass on nothing', () => {
        expect(slice.pairs.length).toBeGreaterThan(0);
        expect(slice.indicators.length).toBeGreaterThan(0);
    });
});

describe('the accent module graph', () => {
    /** Every module `entry` reaches through relative imports, by absolute path. */
    function reached(entry: string): Set<string> {
        const seen = new Set<string>();
        const visit = (file: string): void => {
            if (seen.has(file)) {
                return;
            }
            seen.add(file);
            if (!file.endsWith('.ts')) {
                return;
            }
            const text = readFileSync(file, 'utf8');
            for (const match of text.matchAll(/(?:import|export)[^'"]*?from\s+'(\.[^']+)'/g)) {
                const target = resolve(dirname(file), match[1]!);
                visit(/\.(json|ts)$/.test(target) ? target : `${target}.ts`);
            }
        };
        visit(entry);
        return seen;
    }

    it('reaches the slice and never the whole contract', () => {
        const files = reached(join(SRC, 'accent.ts'));
        expect(files.has(join(SRC, 'accentEntries.json'))).toBe(true);
        expect(files.has(join(SRC, 'contract.json'))).toBe(false);
    });

    it('keeps the contract out of the tone path as well', () => {
        expect(reached(join(SRC, 'tone.ts')).has(join(SRC, 'contract.json'))).toBe(false);
    });
});
