import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scrubCheck } from './scrub-check.mjs';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

describe('scrubCheck', () => {
    it('finds a forbidden word in any text file, whatever the extension', () => {
        const hits = scrubCheck(fixture('dirty'));
        assert.deepEqual(hits.map((h) => h.file).sort(), ['a.css', 'b.json', 'c.md', 'd.ts']);
    });

    it('passes on a clean tree', () => {
        assert.deepEqual(scrubCheck(fixture('clean')), []);
    });

    it('reports line and the lowercase word, case-insensitively', () => {
        const hits = scrubCheck(fixture('dirty'));
        assert.deepEqual(
            hits.find((h) => h.file === 'c.md'),
            { file: 'c.md', line: 3, word: 'candidate' },
        );
        assert.equal(hits.find((h) => h.file === 'b.json').word, 'recruiter');
    });

    it('skips binary files by content', () => {
        assert.deepEqual(scrubCheck(fixture('binary')), []);
    });

    const lines = (text) => {
        const root = mkdtempSync(join(tmpdir(), 'scrub-'));
        try {
            writeFileSync(join(root, 'a.txt'), text.join('\n'));
            return new Set(scrubCheck(root).map((h) => h.line));
        } finally {
            rmSync(root, { recursive: true });
        }
    };

    const POSITIVE = [
        '--color-vum-teal',
        "data-area='bewerbungen'",
        'v-unite',
        '@vum/ui',
        'recruiters',
        'placements',
        'VumLogo',
        'vum_logo',
        'vum2',
        'myvum',
        'recruiterName',
        'isRecruiter',
        'RECRUITER_ID',
        'placementEffects',
        'vermittlung_id',
        'bewerbungsformular',
        'kandidatin',
        'kandidaten',
        'jobPlacement',
        'Candidate',
        'candidates',
        'PLACEMENT_ID',
        'vunite',
        'einreise',
        'Immigration',
        'vumble',
    ];
    const NEGATIVE = ['replacement', 'displacement', 'placed', 'candidacy', 'misplacement'];

    it('catches every identifier shape', () => {
        const hit = lines(POSITIVE);
        POSITIVE.forEach((text, i) => assert.ok(hit.has(i + 1), `missed: ${text}`));
    });

    it('lets ordinary words containing placement or candidate through', () => {
        assert.deepEqual([...lines(NEGATIVE)], []);
    });

    it('checks file and directory names, reported with line 0', () => {
        const root = mkdtempSync(join(tmpdir(), 'scrub-'));
        try {
            mkdirSync(join(root, 'bewerbung'));
            writeFileSync(join(root, 'bewerbung', 'ok.txt'), 'fine\n');
            writeFileSync(join(root, 'vum-logo.svg'), '<svg/>\n');
            writeFileSync(join(root, 'replacement.txt'), 'fine\n');
            assert.deepEqual(
                scrubCheck(root)
                    .map((h) => [h.file, h.line, h.word])
                    .sort(),
                [
                    ['bewerbung', 0, 'bewerbung'],
                    ['bewerbung/ok.txt', 0, 'bewerbung'],
                    ['vum-logo.svg', 0, 'vum'],
                ],
            );
        } finally {
            rmSync(root, { recursive: true });
        }
    });

    it('skips dependency, build, VCS and lockfile paths, and only the declared own paths', () => {
        const root = mkdtempSync(join(tmpdir(), 'scrub-'));
        try {
            for (const dir of [
                'node_modules/x',
                'dist',
                '.git',
                'scripts/fixtures/y',
                'src/scripts',
            ]) {
                mkdirSync(join(root, dir), { recursive: true });
            }
            for (const file of [
                'node_modules/x/i.js',
                'dist/o.js',
                '.git/c',
                'pnpm-lock.yaml',
                'scripts/scrub-check.mjs',
                'scripts/scrub-check.test.mjs',
                'scripts/fixtures/y/f.txt',
                'scripts/other.mjs',
                'src/scripts/scrub-check.mjs',
            ]) {
                writeFileSync(join(root, file), 'vum\n');
            }
            assert.deepEqual(
                scrubCheck(root)
                    .map((h) => h.file)
                    .sort(),
                ['scripts/other.mjs', 'src/scripts/scrub-check.mjs'],
            );
        } finally {
            rmSync(root, { recursive: true });
        }
    });
});
