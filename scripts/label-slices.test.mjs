import { after, describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {
    cpSync,
    existsSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    unlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSlices, familyLabelKeys, renderSlices, writeSlices } from './label-slices.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const fixture = fileURLToPath(new URL('./fixtures/label-slices', import.meta.url));
const cli = fileURLToPath(new URL('./label-slices.mjs', import.meta.url));
const slices = (root) => join(root, 'packages', 'core', 'src', 'catalogues');

const temporary = [];
after(() => {
    for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** A copy of the fixture tree the test may change. */
function fixtureCopy() {
    const dir = mkdtempSync(join(tmpdir(), 'label-slices-'));
    temporary.push(dir);
    cpSync(fixture, dir, { recursive: true });
    return dir;
}

const run = (root, ...args) =>
    spawnSync(process.execPath, [cli, '--root', root, ...args], { encoding: 'utf8' });

describe('familyLabelKeys, over the fixture tree', () => {
    const families = familyLabelKeys(fixture);

    it('takes every `_LABELS` export of the barrel but the whole table, named by its module', () => {
        assert.deepEqual([...families.keys()].sort(), ['date-picker', 'toast']);
    });

    it('reads a shorthand property as its key', () => {
        assert.deepEqual([...families.get('toast')].sort(), ['dismiss', 'toastOpen']);
    });

    it('reads a spread group as every key the group holds', () => {
        assert.deepEqual([...families.get('date-picker')].sort(), [
            'dateFormatDay',
            'dateFormatMonth',
            'dateOpen',
        ]);
    });
});

describe('familyLabelKeys, over the repository', () => {
    const families = familyLabelKeys(repoRoot);

    it("reads the toast's five keys, its shared word included", () => {
        assert.deepEqual([...families.get('toast')].sort(), [
            'dismiss',
            'toastActionAvailable',
            'toastActionKey',
            'toastOpen',
            'writeError',
        ]);
    });

    it("reads the date picker's spread group", () => {
        assert.ok(families.get('date-picker').length > 9);
    });

    it('gives the shared modules no slice', () => {
        for (const module of ['common', 'date-format', 'format', 'merge']) {
            assert.equal(families.has(module), false, module);
        }
    });
});

describe('renderSlices', () => {
    it("writes each family's keys in the whole catalogue's order, formatted as JSON", async () => {
        const rendered = await renderSlices(fixture);
        assert.deepEqual([...rendered.keys()].sort(), [
            'de/date-picker.json',
            'de/toast.json',
            'en/date-picker.json',
            'en/toast.json',
        ]);
        assert.equal(
            rendered.get('de/toast.json'),
            '{\n  "toastOpen": "de toastOpen",\n  "dismiss": "de dismiss"\n}\n',
        );
        assert.deepEqual(Object.keys(JSON.parse(rendered.get('en/date-picker.json'))), [
            'dateFormatMonth',
            'dateOpen',
            'dateFormatDay',
        ]);
    });

    it('fails on a family key the catalogue does not hold', async () => {
        const root = fixtureCopy();
        const de = join(slices(root), 'de.json');
        const catalogue = JSON.parse(readFileSync(de, 'utf8'));
        delete catalogue.dateOpen;
        writeFileSync(de, JSON.stringify(catalogue));
        await assert.rejects(renderSlices(root), /de\.json has no key 'dateOpen'/);
    });
});

describe('checkSlices', () => {
    it('is clean over what the generator wrote', async () => {
        const root = fixtureCopy();
        await writeSlices(root);
        assert.deepEqual(await checkSlices(root), []);
    });

    it('names a slice that is missing', async () => {
        const root = fixtureCopy();
        await writeSlices(root);
        unlinkSync(join(slices(root), 'en', 'toast.json'));
        assert.deepEqual(await checkSlices(root), ['missing: en/toast.json']);
    });

    it('names a slice that differs from what the generator writes', async () => {
        const root = fixtureCopy();
        await writeSlices(root);
        writeFileSync(join(slices(root), 'de', 'date-picker.json'), '{ "dateOpen": "x" }\n');
        assert.deepEqual(await checkSlices(root), ['stale: de/date-picker.json']);
    });

    it('names a slice that has no family', async () => {
        const root = fixtureCopy();
        await writeSlices(root);
        writeFileSync(join(slices(root), 'de', 'gone.json'), '{}\n');
        assert.deepEqual(await checkSlices(root), ['no family: de/gone.json']);
    });
});

describe('the command line', () => {
    it('writes the slices, and its check passes over them and fails on a change', () => {
        const root = fixtureCopy();
        const before = run(root, '--check');
        assert.equal(before.status, 1);
        assert.match(before.stderr, /missing: de\/toast\.json/);

        const written = run(root);
        assert.equal(written.status, 0, written.stderr);
        assert.ok(existsSync(join(slices(root), 'en', 'date-picker.json')));
        assert.equal(run(root, '--check').status, 0);

        writeFileSync(join(slices(root), 'en', 'stray.json'), '{}\n');
        const after = run(root, '--check');
        assert.equal(after.status, 1);
        assert.match(after.stderr, /no family: en\/stray\.json/);
    });
});
