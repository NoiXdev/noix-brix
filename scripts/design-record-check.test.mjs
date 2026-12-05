import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { GOVERNED_ATTRIBUTES, designRecordCheck } from './design-record-check.mjs';

const fixture = (name) =>
    fileURLToPath(new URL(`./fixtures/design-records/${name}`, import.meta.url));

describe('designRecordCheck', () => {
    it('passes on a clean tree', () => {
        assert.deepEqual(designRecordCheck(fixture('clean')), []);
    });

    it('fails on a token copy that is not byte-identical, even when both names agree', () => {
        const hits = designRecordCheck(fixture('stale-copy'));
        assert.deepEqual(
            hits.map((h) => h.kind),
            ['stale-copy'],
        );
    });

    it('fails on a record writing an attribute no linked stylesheet keys on', () => {
        const hits = designRecordCheck(fixture('unkeyed-write'));
        assert.deepEqual(
            hits.map((h) => h.kind),
            ['unkeyed-write'],
        );
        assert.match(hits[0].detail, /data-brix-page-shape/);
    });

    it('resolves a stylesheet href whatever its cache-busting query', () => {
        assert.deepEqual(designRecordCheck(fixture('versioned')), []);
    });

    it('reports an href that resolves to no file instead of throwing', () => {
        const hits = designRecordCheck(fixture('missing-stylesheet'));
        assert.deepEqual(
            hits.map((h) => h.kind),
            ['missing-stylesheet'],
        );
        assert.match(hits[0].detail, /vanished\.css/);
    });

    it('reports a script that writes a legacy name beside a namespaced inline <style> and sheet', () => {
        // Production change that reddens this: dropping the scan of governed names written as
        // string literals in a script, so `setAttribute('data-theme', ...)` is no longer seen.
        // It is green with and without the inline-scoping change, because the inline <style> here
        // keys the NEW name; the witness for the scoping is the whole-file case below.
        const hits = designRecordCheck(fixture('inline-keyed-write-site'));
        assert.deepEqual(
            hits.map((h) => h.kind),
            ['unkeyed-write'],
        );
        assert.match(hits[0].detail, /writes data-theme, which no linked stylesheet keys on/);
    });

    it('reports a record regressed to a legacy spelling as a whole, inline <style> included', () => {
        // Production change that reddens this: letting an inline <style> key a governed name
        // again. Here the legacy name is in both the written and the inline-keyed
        // set, which is the case the unscoped gate passed silently.
        const hits = designRecordCheck(fixture('inline-keyed-whole-file'));
        assert.deepEqual(
            hits.map((h) => h.kind),
            ['unkeyed-write'],
        );
        assert.match(hits[0].detail, /data-theme/);
    });

    it('reads a governed name inside a script comment as no write', () => {
        // Production change that reddens this: dropping the comment strip before the write scan.
        assert.deepEqual(designRecordCheck(fixture('commented-name')), []);
    });

    it('pins the governed set: five namespaced names and their five legacy spellings', () => {
        // Written out by literal on purpose. A rename pass that rewrites the legacy half to the
        // namespaced spelling collapses this Set from ten members to five, and with it every
        // legacy spelling stops being governed while the gate itself stays green.
        assert.deepEqual([...GOVERNED_ATTRIBUTES].sort(), [
            'data-accent',
            'data-brix-accent',
            'data-brix-page-density',
            'data-brix-page-shape',
            'data-brix-table-density',
            'data-brix-theme',
            'data-density',
            'data-page-density',
            'data-page-shape',
            'data-theme',
        ]);
    });

    it('treats prose in element text as no write, and a stylesheet outside tokens/ as unshipped', () => {
        assert.deepEqual(designRecordCheck(fixture('local-sheet')), []);
    });

    it('reports a token copy that has no shipped counterpart', () => {
        const hits = designRecordCheck(fixture('absent-counterpart'));
        assert.deepEqual(
            hits.map((h) => h.kind),
            ['stale-copy'],
        );
        assert.match(hits[0].detail, /no shipped counterpart/);
    });
});
