import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { accentSlice } from './accent-entries.mjs';

const contract = {
    optionalRoles: [{ token: '--info', fallback: '--primary' }],
    pairs: [
        { text: '--foreground', on: '--muted', over: '--muted', min: 4.5 },
        { text: '--info-on-wash', on: '--info', over: '--card', mix: 0.1, min: 4.5 },
        {
            text: '--foreground',
            on: '--muted',
            over: '--background',
            min: 4.5,
            modes: { dark: { over: '--brand-dark' }, light: null },
        },
    ],
    indicators: [
        { ink: '--ring', against: '--card', min: 3, why: 'a reason', recorded: [1, 2] },
        { ink: '--border', against: '--card', min: 3 },
    ],
};

describe('accentSlice', () => {
    const slice = accentSlice(contract, ['--primary', '--ring', '--brand-dark']);

    it('keeps an entry that names a derived role through an optional role', () => {
        assert.deepEqual(
            slice.pairs.map((pair) => pair.index),
            [1, 2],
        );
    });

    it('keeps an entry that names one only in a mode override', () => {
        assert.equal(slice.pairs[1].modes.dark.over, '--brand-dark');
    });

    it('drops what the accent never reads, and keeps the place in the contract', () => {
        assert.deepEqual(slice.indicators, [
            { index: 0, ink: '--ring', against: '--card', min: 3 },
        ]);
    });

    it('copies the optional roles', () => {
        assert.deepEqual(slice.optionalRoles, contract.optionalRoles);
    });
});

describe('the committed slice', () => {
    it('is the slice of the committed contract', () => {
        const src = fileURLToPath(new URL('../packages/tokens/src/', import.meta.url));
        const read = (name) => JSON.parse(readFileSync(`${src}${name}`, 'utf8'));
        assert.deepEqual(read('accentEntries.json'), accentSlice(read('contract.json')));
    });
});
