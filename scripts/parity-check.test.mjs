import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { EXCEPTIONS, parity, parityCheck } from './parity-check.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

describe('parity', () => {
    it('treats a family not ported yet as progress, not a failure', () => {
        const r = parity({ badge: { roles: 4, fixed: 10 }, card: { roles: 2, fixed: 0 } }, {}, {});
        assert.deepEqual(r.missing, ['badge', 'card']);
        assert.deepEqual(r.unknown, []);
        assert.deepEqual(r.mismatched, []);
    });

    it('fails a ported family with a different role count', () => {
        const r = parity(
            { badge: { roles: 4, fixed: 10 } },
            { badge: { roles: 3, fixed: 10 } },
            {},
        );
        assert.deepEqual(r.missing, []);
        assert.deepEqual(r.mismatched, [{ family: 'badge', field: 'roles', vue: 4, react: 3 }]);
    });

    it('fails a ported family with a different fixed count', () => {
        const r = parity({ badge: { roles: 4, fixed: 10 } }, { badge: { roles: 4, fixed: 9 } }, {});
        assert.deepEqual(r.mismatched, [{ family: 'badge', field: 'fixed', vue: 10, react: 9 }]);
    });

    it('passes a ported family whose counts agree', () => {
        const r = parity(
            { badge: { roles: 4, fixed: 10 } },
            { badge: { roles: 4, fixed: 10 } },
            {},
        );
        assert.deepEqual(r, { missing: [], unknown: [], mismatched: [] });
    });

    it('calls a React family with no Vue twin unknown', () => {
        assert.deepEqual(parity({}, { gadget: { roles: 0, fixed: 0 } }, {}).unknown, ['gadget']);
    });

    it('lets a pinned exception silence exactly its field', () => {
        const vue = { badge: { roles: 4, fixed: 10 } };
        const react = { badge: { roles: 3, fixed: 9 } };
        const r = parity(vue, react, { badge: { field: 'fixed', why: 'a reason' } });
        assert.deepEqual(r.mismatched, [{ family: 'badge', field: 'roles', vue: 4, react: 3 }]);
    });

    it('reports the family in alphabetical order, roles before fixed', () => {
        const vue = { b: { roles: 1, fixed: 1 }, a: { roles: 1, fixed: 1 } };
        const react = { b: { roles: 2, fixed: 2 }, a: { roles: 2, fixed: 2 } };
        const r = parity(vue, react, {});
        assert.deepEqual(
            r.mismatched.map((m) => `${m.family}.${m.field}`),
            ['a.roles', 'a.fixed', 'b.roles', 'b.fixed'],
        );
    });
});

describe('parityCheck, over this repository', () => {
    it('holds as the facts files stand', () => {
        const r = parityCheck(repoRoot);
        assert.deepEqual(r.unknown, []);
        assert.deepEqual(r.mismatched, []);
    });

    it('has no exceptions, pinned by name', () => {
        assert.deepEqual(Object.keys(EXCEPTIONS), []);
    });
});
