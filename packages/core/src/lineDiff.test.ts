import { describe, expect, it } from 'vitest';
import {
    diffHunks,
    diffLines,
    formatHunkHeader,
    parseUnifiedDiff,
    splitDiffRows,
    type DiffOp,
} from './lineDiff';

const kinds = (ops: { kind: string }[]) => ops.map((op) => op.kind);

/** Applies the operations to the old lines and answers the new ones, to prove a script. */
function apply(before: string[], ops: DiffOp[]): string[] {
    const out: string[] = [];
    let x = 0;
    for (const op of ops) {
        if (op.kind === 'kept') {
            expect(before[x]).toBe(op.text);
            out.push(op.text);
            x++;
        } else if (op.kind === 'removed') {
            expect(before[x]).toBe(op.text);
            x++;
        } else out.push(op.text);
    }
    expect(x).toBe(before.length);
    return out;
}

describe('diffLines', () => {
    it('finds a changed line between two kept ones', () => {
        expect(kinds(diffLines('a\nb\nc', 'a\nx\nc').ops)).toEqual([
            'kept',
            'removed',
            'added',
            'kept',
        ]);
    });

    it('numbers the lines on both sides', () => {
        const { ops } = diffLines('a\nb\nc', 'a\nx\ny\nc');
        expect(ops).toEqual([
            { kind: 'kept', text: 'a', oldLine: 1, newLine: 1 },
            { kind: 'removed', text: 'b', oldLine: 2 },
            { kind: 'added', text: 'x', newLine: 2 },
            { kind: 'added', text: 'y', newLine: 3 },
            { kind: 'kept', text: 'c', oldLine: 3, newLine: 4 },
        ]);
    });

    it('reads \\r\\n and \\r as \\n, and a final newline as no line', () => {
        expect(diffLines('a\r\nb\r\n', 'a\nb').ops.every((op) => op.kind === 'kept')).toBe(true);
        expect(diffLines('a\rb', 'a\nb\n').ops).toHaveLength(2);
        expect(diffLines('', '').ops).toEqual([]);
    });

    it('keeps every line of two equal texts', () => {
        const { ops, approximate } = diffLines('one\ntwo\nthree', 'one\ntwo\nthree');
        expect(kinds(ops)).toEqual(['kept', 'kept', 'kept']);
        expect(approximate).toBe(false);
    });

    it('finds a shortest script that turns one text into the other', () => {
        const before = 'a b c a b b a'.split(' ');
        const after = 'c b a b a c'.split(' ');
        const { ops } = diffLines(before.join('\n'), after.join('\n'));
        expect(apply(before, ops)).toEqual(after);
        // Myers' example: the shortest edit script has five steps.
        expect(ops.filter((op) => op.kind !== 'kept')).toHaveLength(5);
    });

    it('proves itself on shuffled texts', () => {
        let seed = 7;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let round = 0; round < 40; round++) {
            const before = Array.from({ length: 30 }, () => String(Math.floor(random() * 6)));
            const after = before
                .filter(() => random() > 0.3)
                .flatMap((line) => (random() > 0.8 ? [line, 'x'] : [line]));
            expect(apply(before, diffLines(before.join('\n'), after.join('\n')).ops)).toEqual(
                after,
            );
        }
    });

    it('puts the removals of a change before its additions', () => {
        expect(kinds(diffLines('a\nb', 'x\ny').ops)).toEqual([
            'removed',
            'removed',
            'added',
            'added',
        ]);
    });

    it('gives up on a very large diff in time, as one removal and one addition', () => {
        const big = Array.from({ length: 50_000 }, (_, i) => `line ${i}`).join('\n');
        const changed = Array.from({ length: 50_000 }, (_, i) => `changed ${i}`).join('\n');
        const started = performance.now();
        const { ops, approximate } = diffLines(`head\n${big}\ntail`, `head\n${changed}\ntail`, {
            limit: 20_000,
        });
        expect(performance.now() - started).toBeLessThan(2000);
        expect(approximate).toBe(true);
        expect(ops[0]).toEqual({ kind: 'kept', text: 'head', oldLine: 1, newLine: 1 });
        expect(ops[1]!.kind).toBe('removed');
        expect(ops[50_001]!.kind).toBe('added');
        expect(ops[ops.length - 1]!.text).toBe('tail');
        expect(ops).toHaveLength(100_002);
    });

    it('gives up when the search itself passes the budget', () => {
        // Every line has a counterpart, so only the search can tell.
        const before = Array.from({ length: 400 }, (_, i) => String(i));
        const after = [...before].reverse();
        const { approximate, ops } = diffLines(before.join('\n'), after.join('\n'), {
            limit: 20,
        });
        expect(approximate).toBe(true);
        expect(apply(before, ops)).toEqual(after);
    });
});

const prepared = [
    'diff --git a/checklist.txt b/checklist.txt',
    'index 1a2b3c4..5d6e7f8 100644',
    '--- a/checklist.txt',
    '+++ b/checklist.txt',
    '@@ -1,3 +1,3 @@ Service checklist',
    ' Check the tyre pressure',
    '-Clean and oil the chain',
    '+Clean the chain',
    ' Check both brakes',
    '@@ -19,2 +19,2 @@ Before pick-up',
    '-Wipe the frame',
    '+Wipe the frame and the rims',
    ' Hang the bike on the rail',
    '\\ No newline at end of file',
].join('\n');

describe('parseUnifiedDiff', () => {
    it('reads two hunks with their section text and skips the file headers', () => {
        const { hunks, errors } = parseUnifiedDiff(prepared);
        expect(errors).toEqual([]);
        expect(hunks).toHaveLength(2);
        expect(hunks[0]).toMatchObject({
            oldStart: 1,
            oldCount: 3,
            newStart: 1,
            newCount: 3,
            section: 'Service checklist',
        });
        expect(kinds(hunks[0]!.lines)).toEqual(['kept', 'removed', 'added', 'kept']);
        expect(hunks[0]!.lines[1]).toEqual({
            kind: 'removed',
            text: 'Clean and oil the chain',
            oldLine: 2,
        });
        expect(hunks[1]!.lines[1]).toEqual({
            kind: 'added',
            text: 'Wipe the frame and the rims',
            newLine: 19,
        });
    });

    it('reads the missing newline note as a meta line', () => {
        const { hunks } = parseUnifiedDiff(prepared);
        expect(hunks[1]!.lines[3]).toEqual({ kind: 'meta', text: '\\ No newline at end of file' });
    });

    it('reports a malformed header and draws what follows as context', () => {
        const { hunks, errors } = parseUnifiedDiff(
            ['@@ -1,1 +1,1 @@', '-a', '+b', '@@ broken @@', '-c', ' d'].join('\n'),
        );
        expect(errors).toEqual([4]);
        expect(hunks[1]!.header).toBe('@@ broken @@');
        expect(hunks[1]!.lines).toEqual([
            { kind: 'kept', text: '-c' },
            { kind: 'kept', text: ' d' },
        ]);
    });

    it('reads a removed line that looks like a file header while the counts run', () => {
        const { hunks } = parseUnifiedDiff(['@@ -1,1 +0,0 @@', '--- a note'].join('\n'));
        expect(hunks[0]!.lines).toEqual([{ kind: 'removed', text: '-- a note', oldLine: 1 }]);
    });

    it('formats a header from its numbers, or as it was written', () => {
        expect(
            formatHunkHeader({ oldStart: 1, oldCount: 4, newStart: 1, newCount: 5, lines: [] }),
        ).toBe('@@ -1,4 +1,5 @@');
        expect(formatHunkHeader(parseUnifiedDiff(prepared).hunks[0]!)).toBe(
            '@@ -1,3 +1,3 @@ Service checklist',
        );
    });
});

const lines = (count: number, prefix = 'line') =>
    Array.from({ length: count }, (_, i) => `${prefix} ${i + 1}`);

describe('diffHunks', () => {
    // A change, twenty unchanged lines, a change.
    const before = ['a', ...lines(20), 'b'].join('\n');
    const after = ['A', ...lines(20), 'B'].join('\n');
    const { ops } = diffLines(before, after);

    it('folds a long unchanged run and keeps the context either side of it', () => {
        const rows = diffHunks(ops, { context: 3, open: new Set() });
        expect(rows.map((row) => row.kind)).toEqual([
            'hunk',
            'line',
            'line',
            'line',
            'line',
            'line',
            'fold',
            'hunk',
            'line',
            'line',
            'line',
            'line',
            'line',
        ]);
        expect(rows[6]).toEqual({ kind: 'fold', id: 'fold-5', count: 14 });
        expect(rows[0]).toEqual({
            kind: 'hunk',
            hunk: expect.objectContaining({ oldStart: 1, oldCount: 4, newStart: 1, newCount: 4 }),
        });
        expect(rows[7]).toEqual({
            kind: 'hunk',
            hunk: expect.objectContaining({ oldStart: 19, oldCount: 4, newStart: 19, newCount: 4 }),
        });
    });

    it('unfolds a run whose id is open, joining the hunks', () => {
        const rows = diffHunks(ops, { context: 3, open: new Set(['fold-5']) });
        expect(rows.filter((row) => row.kind === 'fold')).toEqual([]);
        expect(rows.filter((row) => row.kind === 'hunk')).toHaveLength(1);
        expect(rows.filter((row) => row.kind === 'line')).toHaveLength(24);
    });

    it('keeps three lines of a leading run of five and folds two', () => {
        const { ops: leading } = diffLines(
            [...lines(5), 'x'].join('\n'),
            [...lines(5), 'y'].join('\n'),
        );
        const rows = diffHunks(leading, { context: 3, open: new Set() });
        expect(rows[0]).toEqual({ kind: 'fold', id: 'fold-1', count: 2 });
        expect(rows[1]!.kind).toBe('hunk');
        expect(rows.filter((row) => row.kind === 'line')).toHaveLength(5);
    });

    it('pairs removals against additions for a split view, with gaps opposite', () => {
        const { ops: change } = diffLines('a\nb\nc', 'a\nx\ny\nc');
        const split = splitDiffRows(diffHunks(change, { context: 3, open: new Set() }));
        expect(split.map((row) => row.kind)).toEqual(['hunk', 'pair', 'pair', 'pair', 'pair']);
        expect(split[1]).toEqual({ kind: 'pair', old: change[0], new: change[0] });
        expect(split[2]).toEqual({ kind: 'pair', old: change[1], new: change[2] });
        expect(split[3]).toEqual({ kind: 'pair', old: null, new: change[3] });
        expect(
            splitDiffRows([{ kind: 'line', line: { kind: 'meta', text: '\\ No newline' } }]),
        ).toEqual([{ kind: 'meta', text: '\\ No newline' }]);
    });

    it('returns the lines alone when nothing changed', () => {
        const { ops: same } = diffLines('a\nb', 'a\nb');
        expect(diffHunks(same, { context: 3, open: new Set() })).toEqual([
            { kind: 'line', line: same[0] },
            { kind: 'line', line: same[1] },
        ]);
    });
});
