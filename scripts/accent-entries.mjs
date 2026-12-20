/**
 * Writes `packages/tokens/src/accentEntries.json`: the part of the contract the runtime accent
 * reads, so that `@noix-dev/brix-tokens/accent` does not carry the whole `contract.json` into an
 * application's bundle (ADR 0044). It keeps the optional roles and every `pairs` and `indicators`
 * entry that names a role the accent derives, outright or through an optional role's fallback,
 * in any mode, with the entry's place in the contract. Of an entry it drops `why` and
 * `recorded`, which the accent never reads.
 *
 * The tokens suite (`tests/accent-entries-slice.test.ts`) derives the same slice from the
 * contract and the accent's own roles, and fails when this file is behind. Run `pnpm
 * accent:entries` after a change to the contract.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The roles `accentRoles` returns. The tokens suite holds this list to the code. */
export const DERIVED = [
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
];

const DROPPED = new Set(['why', 'recorded']);

/** Every role an entry names, in its shared fields and in each mode's override. */
function namedRoles(entry, fields) {
    const names = fields.map((field) => entry[field]).filter((name) => name !== undefined);
    for (const override of Object.values(entry.modes ?? {})) {
        if (override === null) continue;
        for (const field of ['over', 'against']) {
            if (override[field] !== undefined) names.push(override[field]);
        }
    }
    return names;
}

/** The slice of `contract` the accent reads, as the object the JSON file holds. */
export function accentSlice(contract, derived = DERIVED) {
    const roles = new Set(derived);
    const fallbacks = new Map(contract.optionalRoles.map((role) => [role.token, role.fallback]));
    const reaches = (name) => {
        const seen = new Set();
        while (!roles.has(name) && fallbacks.has(name) && !seen.has(name)) {
            seen.add(name);
            name = fallbacks.get(name);
        }
        return roles.has(name);
    };
    const keep = (entries, fields) =>
        entries.flatMap((entry, index) =>
            namedRoles(entry, fields).some(reaches)
                ? [
                      {
                          index,
                          ...Object.fromEntries(
                              Object.entries(entry).filter(([key]) => !DROPPED.has(key)),
                          ),
                      },
                  ]
                : [],
        );
    return {
        optionalRoles: contract.optionalRoles,
        pairs: keep(contract.pairs, ['text', 'on', 'over']),
        indicators: keep(contract.indicators, ['ink', 'over', 'against']),
    };
}

/** Writes the slice for the contract under `root`, formatted as the repository formats JSON. */
export async function writeAccentEntries(root = ROOT) {
    const tokens = join(root, 'packages', 'tokens', 'src');
    const contract = JSON.parse(readFileSync(join(tokens, 'contract.json'), 'utf8'));
    const slice = accentSlice(contract);
    const file = join(tokens, 'accentEntries.json');
    const config = (await resolveConfig(file)) ?? {};
    writeFileSync(
        file,
        await format(JSON.stringify(slice, null, 4), { ...config, filepath: file }),
    );
    return slice;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const slice = await writeAccentEntries();
    console.log(
        `wrote accentEntries.json: ${slice.pairs.length} pairs, ${slice.indicators.length} indicators`,
    );
}
