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

/** `apply` without an assertion per line, for the large texts: the new lines, or `null`. */
function replay(before: string[], ops: DiffOp[]): string[] | null {
    const out: string[] = [];
    let x = 0;
    for (const op of ops) {
        if (op.kind !== 'added' && before[x++] !== op.text) return null;
        if (op.kind !== 'removed') out.push(op.text);
    }
    return x === before.length ? out : null;
}

describe('diffLines', () => {
    it('takes a new file of 140 000 lines and a 70 000-line replacement without a throw', () => {
        // A spread of a run into one call is an argument list: V8 caps it near 125 000.
        const file = Array.from({ length: 140_000 }, (_, i) => `part ${i}`);
        const added = diffLines('', file.join('\n'));
        expect(added.ops).toHaveLength(140_000);
        expect(replay([], added.ops)).toEqual(file);

        const old = Array.from({ length: 70_000 }, (_, i) => `old ${i}`);
        const next = Array.from({ length: 70_000 }, (_, i) => `new ${i}`);
        const replaced = diffLines(old.join('\n'), next.join('\n'), { limit: 20_000 });
        expect(replaced.ops).toHaveLength(140_000);
        expect(replay(old, replaced.ops)).toEqual(next);
    });

    describe('a side with no counterpart needs no search', () => {
        // A new, deleted or fully replaced file: the block script is the only script there is.
        const cases = (size: number): [string, string[], string[]][] => {
            const file = Array.from({ length: size }, (_, i) => `part ${i}`);
            const other = Array.from({ length: size }, (_, i) => `spare ${i}`);
            return [
                [`a new file of ${size} lines`, [], file],
                [`a deleted file of ${size} lines`, file, []],
                [`a file of ${size} lines replaced in full`, file, other],
            ];
        };
        it.each([...cases(3_200), ...cases(50_000)])(
            "is exact for %s, with the defaults and with the view's limit",
            (_, old, next) => {
                for (const options of [{}, { limit: 20_000 }, { limit: 3 }]) {
                    const { ops, approximate } = diffLines(
                        old.join('\n'),
                        next.join('\n'),
                        options,
                    );
                    expect(approximate).toBe(false);
                    expect(replay(old, ops)).toEqual(next);
                }
            },
        );
    });

    describe('bounded by work', () => {
        const size = 50_000;
        const base = Array.from({ length: size }, (_, i) => `line ${i}`);
        // The three texts the review timed at 2.2 to 3.4 s with the distance bound alone.
        const costly: [string, string[], string[]][] = [
            ['every fifth line changed', base, base.map((l, i) => (i % 5 === 0 ? `x ${i}` : l))],
            [
                'five repeating lines',
                Array.from({ length: size }, (_, i) => `r${i % 5}`),
                Array.from({ length: size }, (_, i) => `r${(i * 3 + 1) % 5}`),
            ],
            ['one text reversed', base, [...base].reverse()],
        ];
        it.each(costly)('falls back, still correct, on %s', (_, old, next) => {
            const { ops, approximate } = diffLines(old.join('\n'), next.join('\n'), {
                limit: 20_000,
            });
            expect(approximate).toBe(true);
            expect(replay(old, ops)).toEqual(next);
        });

        it('starts the fallback past 6 668 changed lines of 50 000, not before', () => {
            // The step count is deterministic: every 15th line changed (6 668 changed lines) is
            // searched in full with the default budget, every 14th (7 144) falls back.
            const every = (n: number) => base.map((l, i) => (i % n === 0 ? `x ${i}` : l));
            const fifteenth = diffLines(base.join('\n'), every(15).join('\n'), { limit: 20_000 });
            expect(fifteenth.approximate).toBe(false);
            expect(fifteenth.ops.filter((op) => op.kind !== 'kept')).toHaveLength(6_668);
            const fourteenth = diffLines(base.join('\n'), every(14).join('\n'), {
                limit: 20_000,
            });
            expect(fourteenth.approximate).toBe(true);
            expect(replay(base, fourteenth.ops)).toEqual(every(14));
        });

        it('keeps the common start and end in the fallback', () => {
            const old = ['head', ...lines(40), 'tail'];
            const next = ['head', ...lines(40).reverse(), 'tail'];
            const { ops, approximate } = diffLines(old.join('\n'), next.join('\n'), {
                budget: 50,
            });
            expect(approximate).toBe(true);
            expect(ops[0]).toEqual({ kind: 'kept', text: 'head', oldLine: 1, newLine: 1 });
            expect(ops.at(-1)).toEqual({ kind: 'kept', text: 'tail', oldLine: 42, newLine: 42 });
            expect(kinds(ops.slice(1, -1))).toEqual([
                ...Array<string>(40).fill('removed'),
                ...Array<string>(40).fill('added'),
            ]);
            expect(apply(old, ops)).toEqual(next);
        });

        it('stays exact with an unbounded budget', () => {
            const old = lines(40);
            const next = [...old].reverse();
            expect(
                diffLines(old.join('\n'), next.join('\n'), { budget: Infinity }).approximate,
            ).toBe(false);
        });
    });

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

    it('draws a large full replacement as one removal and one addition, exactly', () => {
        const big = Array.from({ length: 50_000 }, (_, i) => `line ${i}`).join('\n');
        const changed = Array.from({ length: 50_000 }, (_, i) => `changed ${i}`).join('\n');
        const { ops, approximate } = diffLines(`head\n${big}\ntail`, `head\n${changed}\ntail`, {
            limit: 20_000,
        });
        expect(approximate).toBe(false);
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

    it('keeps a removal beside its addition across a note in a split view', () => {
        const rows = splitDiffRows([
            { kind: 'line', line: { kind: 'removed', text: 'b', oldLine: 2 } },
            { kind: 'line', line: { kind: 'meta', text: '\\ No newline at end of file' } },
            { kind: 'line', line: { kind: 'added', text: 'b', newLine: 2 } },
        ]);
        expect(rows).toEqual([
            {
                kind: 'pair',
                old: { kind: 'removed', text: 'b', oldLine: 2 },
                new: { kind: 'added', text: 'b', newLine: 2 },
            },
            { kind: 'meta', text: '\\ No newline at end of file' },
        ]);
    });

    it('reads a context that is not a number as three', () => {
        expect(diffHunks(ops, { context: Number.NaN, open: new Set() })).toEqual(
            diffHunks(ops, { context: 3, open: new Set() }),
        );
    });

    it('returns the lines alone when nothing changed', () => {
        const { ops: same } = diffLines('a\nb', 'a\nb');
        expect(diffHunks(same, { context: 3, open: new Set() })).toEqual([
            { kind: 'line', line: same[0] },
            { kind: 'line', line: same[1] },
        ]);
    });
});
