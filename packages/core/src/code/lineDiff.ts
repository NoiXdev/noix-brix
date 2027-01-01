/**
 * A line diff and the reading of a prepared unified diff, framework-free, for the diff view of
 * both component packages. No library: the search is Myers' O(ND) shortest edit script in its
 * linear-space form, run over line ids rather than strings.
 */

/** One line of a line diff: kept on both sides, taken out of the old text, or put into the new. */
export interface DiffOp {
    kind: 'kept' | 'removed' | 'added';
    /** The line's text, without its line ending. */
    text: string;
    /** Its 1-based number in the old text; absent on an added line. */
    oldLine?: number;
    /** Its 1-based number in the new text; absent on a removed line. */
    newLine?: number;
}

/** A line of a hunk: an operation, or a note such as `\ No newline at end of file`. */
export type DiffLine = DiffOp | { kind: 'meta'; text: string };

/** A group of lines with its place in both texts, as a unified diff's `@@` header gives it. */
export interface DiffHunk {
    oldStart: number;
    oldCount: number;
    newStart: number;
    newCount: number;
    /** The text after the second `@@`, where a prepared diff names the section. */
    section?: string;
    /**
     * The header as a prepared diff wrote it. A malformed header keeps its text here, and the
     * numbers then continue from the hunk before it.
     */
    header?: string;
    lines: DiffLine[];
}

/** A row to draw: a hunk's header, a line, or a folded run of unchanged lines. */
export type DiffRow =
    | { kind: 'hunk'; hunk: DiffHunk }
    | { kind: 'line'; line: DiffLine }
    | { kind: 'fold'; id: string; count: number };

/** Splits a text into lines: `\r\n` and `\r` read as `\n`, and a final newline adds no line. */
function splitLines(text: string): string[] {
    if (text === '') return [];
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    if (lines[lines.length - 1] === '') lines.pop();
    return lines;
}

interface Point {
    x: number;
    y: number;
}

/** The steps a line diff may take before it falls back to one removal and one addition. */
const DIFF_WORK_BUDGET = 25_000_000;

/**
 * What the search may still spend: `steps` elementary steps (one diagonal tried, or one line
 * matched along a snake), shared by every box of one search.
 */
interface Work {
    steps: number;
}

/**
 * The middle snake of the box from (left, top) to (right, bottom), as two points, `null` for an
 * empty box, or `'over'` when the edit distance passes `budget` or the search runs out of `work`.
 * Myers 1986, section 4b: a forward and a backward search meet half way, in O(N + M) memory.
 */
function middleSnake(
    a: Int32Array,
    b: Int32Array,
    left: number,
    top: number,
    right: number,
    bottom: number,
    budget: number,
    work: Work,
): [Point, Point] | null | 'over' {
    const width = right - left;
    const height = bottom - top;
    const size = width + height;
    if (size === 0) return null;
    const delta = width - height;
    const odd = (delta & 1) !== 0;
    const max = Math.ceil(size / 2);
    const offset = max + 1;
    const vf = new Int32Array(2 * max + 3);
    const vb = new Int32Array(2 * max + 3);
    vf[offset + 1] = left;
    vb[offset + 1] = bottom;
    for (let d = 0; d <= max; d++) {
        if (2 * d - 1 > budget) return 'over';
        // Both passes of this round try 2(d + 1) diagonals; the snakes are counted as they run.
        work.steps -= 2 * (d + 1);
        if (work.steps < 0) return 'over';
        for (let k = d; k >= -d; k -= 2) {
            const c = k - delta;
            let x: number;
            let px: number;
            if (k === -d || (k !== d && vf[offset + k - 1]! < vf[offset + k + 1]!)) {
                px = x = vf[offset + k + 1]!;
            } else {
                px = vf[offset + k - 1]!;
                x = px + 1;
            }
            let y = top + (x - left) - k;
            const py = d === 0 || x !== px ? y : y - 1;
            const fromX = x;
            while (x < right && y < bottom && a[x] === b[y]) {
                x++;
                y++;
            }
            work.steps -= x - fromX;
            vf[offset + k] = x;
            if (odd && c >= -(d - 1) && c <= d - 1 && y >= vb[offset + c]!) {
                return [
                    { x: px, y: py },
                    { x, y },
                ];
            }
        }
        for (let c = d; c >= -d; c -= 2) {
            const k = c + delta;
            let y: number;
            let py: number;
            if (c === -d || (c !== d && vb[offset + c - 1]! > vb[offset + c + 1]!)) {
                py = y = vb[offset + c + 1]!;
            } else {
                py = vb[offset + c - 1]!;
                y = py - 1;
            }
            let x = left + (y - top) + k;
            const px = d === 0 || y !== py ? x : x + 1;
            const fromX = x;
            while (x > left && y > top && a[x - 1] === b[y - 1]) {
                x--;
                y--;
            }
            work.steps -= fromX - x;
            vb[offset + c] = y;
            if (!odd && k >= -d && k <= d && x <= vf[offset + k]!) {
                return [
                    { x, y },
                    { x: px, y: py },
                ];
            }
        }
    }
    return null;
}

/**
 * The points of a shortest edit path through the box, recursively by middle snakes (the depth is
 * about log2 of the edit distance). `'over'` from any box gives up the whole search.
 */
function findPath(
    a: Int32Array,
    b: Int32Array,
    left: number,
    top: number,
    right: number,
    bottom: number,
    budget: number,
    work: Work,
): Point[] | null | 'over' {
    const snake = middleSnake(a, b, left, top, right, bottom, budget, work);
    if (snake === null || snake === 'over') return snake;
    const [start, finish] = snake;
    const head = findPath(a, b, left, top, start.x, start.y, Infinity, work);
    if (head === 'over') return 'over';
    const tail = findPath(a, b, finish.x, finish.y, right, bottom, Infinity, work);
    if (tail === 'over') return 'over';
    // Joined by a loop: a spread is an argument list, and an engine caps those.
    const path: Point[] = head ?? [start];
    for (const point of tail ?? [finish]) path.push(point);
    return path;
}

/** Within each run of changes, removals first and additions after, each in their order. */
function removalsFirst(ops: DiffOp[]): DiffOp[] {
    const out: DiffOp[] = [];
    let removed: DiffOp[] = [];
    let added: DiffOp[] = [];
    // One push per line: a spread of a run is an argument list, which an engine caps (V8 at
    // about 125 000, JavaScriptCore at 65 536), and a run of changed lines has no such bound.
    const flush = () => {
        for (const op of removed) out.push(op);
        for (const op of added) out.push(op);
        removed = [];
        added = [];
    };
    for (const op of ops) {
        if (op.kind === 'kept') {
            flush();
            out.push(op);
        } else if (op.kind === 'removed') removed.push(op);
        else added.push(op);
    }
    flush();
    return out;
}

/**
 * The line operations that turn `before` into `after`: kept, removed and added lines, with their
 * line numbers on each side, by a shortest-edit-script search over lines. Line endings `\r\n`
 * and `\r` read as `\n`, and a final newline does not make an empty last line.
 *
 * The search is bounded twice. `limit` bounds the edit distance (unbounded when not given), and
 * `budget` bounds the work: the elementary steps the search may take, one per diagonal tried and
 * one per line matched along the way: twenty-five million when not given, `Infinity` for an exact
 * search at any cost. Measured in Node on 50 000 lines a side with every nth line changed, at a
 * load average of 75 to 120: the fallback starts between 6 668 and 7 144 changed lines, where the
 * exact search took 0.2 to 0.6 s; a search that spends the budget gives up after 0.2 to 0.3 s on
 * the costliest texts (every fifth line changed, five repeating lines, one text reversed). When
 * either bound is passed, the region between the common start and the common end is reported as
 * one removal block and one addition block, and `approximate` is `true`: the result is still a
 * correct edit script (applied to the old text it gives the new one), only not the shortest. A
 * cheap lower bound (lines of one side with no counterpart on the other) settles most such cases
 * before any search runs. Where no changed line has a counterpart at all (a new, deleted or fully
 * replaced file) the two blocks are the shortest script, so no search runs and `approximate` is
 * `false` whatever the size and either bound. Nothing here is asynchronous: the bound is what
 * keeps a page responsive.
 */
export function diffLines(
    before: string,
    after: string,
    options: { limit?: number; budget?: number } = {},
): { ops: DiffOp[]; approximate: boolean } {
    const oldLines = splitLines(before);
    const newLines = splitLines(after);
    const ids = new Map<string, number>();
    const idOf = (line: string): number => {
        let id = ids.get(line);
        if (id === undefined) {
            id = ids.size;
            ids.set(line, id);
        }
        return id;
    };
    const a = Int32Array.from(oldLines, idOf);
    const b = Int32Array.from(newLines, idOf);
    const limit = options.limit ?? Infinity;

    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) start++;
    let endA = a.length;
    let endB = b.length;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA--;
        endB--;
    }

    const ops: DiffOp[] = [];
    const kept = (x: number, y: number) =>
        ops.push({ kind: 'kept', text: oldLines[x]!, oldLine: x + 1, newLine: y + 1 });
    const removed = (x: number) =>
        ops.push({ kind: 'removed', text: oldLines[x]!, oldLine: x + 1 });
    const added = (y: number) => ops.push({ kind: 'added', text: newLines[y]!, newLine: y + 1 });

    for (let i = 0; i < start; i++) kept(i, i);

    // The distance is at least the lines of either side that the other side cannot match.
    const counts = new Map<number, number>();
    for (let x = start; x < endA; x++) counts.set(a[x]!, (counts.get(a[x]!) ?? 0) + 1);
    let matchable = 0;
    for (let y = start; y < endB; y++) {
        const left = counts.get(b[y]!) ?? 0;
        if (left > 0) {
            matchable++;
            counts.set(b[y]!, left - 1);
        }
    }
    const floor = endA - start + (endB - start) - 2 * matchable;

    const work: Work = { steps: options.budget ?? DIFF_WORK_BUDGET };
    // With no line of the changed region matchable, the block script is the only script there
    // is: a new, deleted or fully replaced file needs no search and is exact at any size.
    const path =
        matchable === 0
            ? 'blocks'
            : floor > limit
              ? 'over'
              : findPath(a, b, start, start, endA, endB, limit, work);
    let approximate = false;
    if (path === 'over' || path === 'blocks') {
        approximate = path === 'over';
        for (let x = start; x < endA; x++) removed(x);
        for (let y = start; y < endB; y++) added(y);
    } else if (path !== null) {
        for (let i = 1; i < path.length; i++) {
            let { x, y } = path[i - 1]!;
            const { x: x2, y: y2 } = path[i]!;
            while (x < x2 && y < y2 && a[x] === b[y]) kept(x++, y++);
            if (x2 - x < y2 - y) added(y++);
            else if (x2 - x > y2 - y) removed(x++);
            while (x < x2 && y < y2 && a[x] === b[y]) kept(x++, y++);
        }
    }

    for (let i = 0; i < a.length - endA; i++) kept(endA + i, endB + i);
    return { ops: removalsFirst(ops), approximate };
}

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/;

/**
 * Reads a prepared unified diff: `@@ -a,b +c,d @@ section` hunks, with ` `, `-` and `+` lines
 * and `\ No newline at end of file` as a `meta` line. File headers (`diff `, `index `, `--- `,
 * `+++ `) and anything before the first hunk are skipped. A line that starts with `@@` and is
 * not a hunk header is reported in `errors` (its 1-based line number in `text`); it starts a
 * hunk of its own whose numbers continue from the one before, keeping the line as `header`, and
 * the lines after it are drawn as context, as written, up to the next valid header.
 */
export function parseUnifiedDiff(text: string): { hunks: DiffHunk[]; errors: number[] } {
    const hunks: DiffHunk[] = [];
    const errors: number[] = [];
    let hunk: DiffHunk | null = null;
    let malformed = false;
    let oldLine = 1;
    let newLine = 1;
    splitLines(text).forEach((line, index) => {
        if (line.startsWith('@@')) {
            const match = HUNK_HEADER.exec(line);
            if (match) {
                malformed = false;
                oldLine = Number(match[1]);
                newLine = Number(match[3]);
                hunk = {
                    oldStart: oldLine,
                    oldCount: match[2] === undefined ? 1 : Number(match[2]),
                    newStart: newLine,
                    newCount: match[4] === undefined ? 1 : Number(match[4]),
                    header: line,
                    lines: [],
                };
                if (match[5]) hunk.section = match[5];
                if (oldLine === 0) oldLine = 1;
                if (newLine === 0) newLine = 1;
            } else {
                errors.push(index + 1);
                malformed = true;
                hunk = {
                    oldStart: oldLine,
                    oldCount: 0,
                    newStart: newLine,
                    newCount: 0,
                    header: line,
                    lines: [],
                };
            }
            hunks.push(hunk);
            return;
        }
        if (hunk === null) return;
        const current: DiffHunk = hunk;
        if (malformed) {
            current.lines.push({ kind: 'kept', text: line });
            current.oldCount++;
            current.newCount++;
            return;
        }
        // While the header's counts are not used up, a sign is a line's sign even where the line
        // reads like a file header (a removed `-- x` is written `--- x`); after them, a file header
        // ends the hunk.
        const used =
            oldLine - Math.max(1, current.oldStart) >= current.oldCount &&
            newLine - Math.max(1, current.newStart) >= current.newCount;
        if (used && /^(diff |index |--- |\+\+\+ )/.test(line)) {
            hunk = null;
            return;
        }
        const sign = line[0];
        const body = line.slice(1);
        if (sign === '-') current.lines.push({ kind: 'removed', text: body, oldLine: oldLine++ });
        else if (sign === '+')
            current.lines.push({ kind: 'added', text: body, newLine: newLine++ });
        else if (sign === '\\') current.lines.push({ kind: 'meta', text: line });
        else if (sign === ' ' || line === '')
            current.lines.push({
                kind: 'kept',
                text: body,
                oldLine: oldLine++,
                newLine: newLine++,
            });
        else current.lines.push({ kind: 'meta', text: line });
    });
    return { hunks, errors };
}

/**
 * Groups line operations into hunks for drawing: every change with `context` unchanged lines on
 * either side. A run of unchanged lines longer than `2 × context` between two changes, and a
 * leading or trailing run longer than `context`, folds into one `fold` row, whose `id` (stable
 * for the same operations) unfolds it when it is in `open`; an unfolded run joins the hunks on
 * either side of it. Each hunk starts with a `hunk` row whose numbers are computed. Operations
 * with no change at all are returned as their lines, with no hunk and no fold.
 */
export function diffHunks(
    ops: DiffOp[],
    options: { context: number; open: ReadonlySet<string> },
): DiffRow[] {
    // A value that is not a number (`NaN`, `Infinity`) would index nothing: it reads as 3.
    const context = Number.isFinite(options.context) ? Math.max(0, Math.floor(options.context)) : 3;
    if (!ops.some((op) => op.kind !== 'kept')) return ops.map((line) => ({ kind: 'line', line }));

    // Which unchanged lines are folded, by run.
    const folded = new Array<boolean>(ops.length).fill(false);
    const folds = new Map<number, { id: string; count: number }>();
    let index = 0;
    while (index < ops.length) {
        if (ops[index]!.kind !== 'kept') {
            index++;
            continue;
        }
        const runStart = index;
        while (index < ops.length && ops[index]!.kind === 'kept') index++;
        const runEnd = index;
        const leading = runStart === 0;
        const trailing = runEnd === ops.length;
        const keepBefore = leading ? 0 : context;
        const keepAfter = trailing ? 0 : context;
        const from = runStart + keepBefore;
        const to = runEnd - keepAfter;
        if (to - from <= 0) continue;
        const id = `fold-${ops[from]!.oldLine ?? from}`;
        if (options.open.has(id)) continue;
        for (let i = from; i < to; i++) folded[i] = true;
        folds.set(from, { id, count: to - from });
    }

    const rows: DiffRow[] = [];
    let oldSeen = 0;
    let newSeen = 0;
    let i = 0;
    while (i < ops.length) {
        const fold = folds.get(i);
        if (fold) {
            rows.push({ kind: 'fold', ...fold });
            for (let j = i; j < i + fold.count; j++) {
                oldSeen = ops[j]!.oldLine ?? oldSeen;
                newSeen = ops[j]!.newLine ?? newSeen;
            }
            i += fold.count;
            continue;
        }
        const lines: DiffOp[] = [];
        while (i < ops.length && !folded[i]) lines.push(ops[i++]!);
        const oldLines = lines.filter((op) => op.oldLine !== undefined);
        const newLines = lines.filter((op) => op.newLine !== undefined);
        const hunk: DiffHunk = {
            oldStart: oldLines[0]?.oldLine ?? oldSeen,
            oldCount: oldLines.length,
            newStart: newLines[0]?.newLine ?? newSeen,
            newCount: newLines.length,
            lines,
        };
        rows.push({ kind: 'hunk', hunk });
        for (const line of lines) rows.push({ kind: 'line', line });
        oldSeen = oldLines[oldLines.length - 1]?.oldLine ?? oldSeen;
        newSeen = newLines[newLines.length - 1]?.newLine ?? newSeen;
    }
    return rows;
}

/** A row of a side-by-side diff: a header, a fold, a note, or an old line beside a new one. */
export type DiffSplitRow =
    | { kind: 'hunk'; hunk: DiffHunk }
    | { kind: 'fold'; id: string; count: number }
    | { kind: 'meta'; text: string }
    | { kind: 'pair'; old: DiffOp | null; new: DiffOp | null };

/**
 * Pairs the rows of a diff for drawing old beside new: a kept line on both sides, and within one
 * run of changes the removals against the additions in order, the side with no counterpart left
 * `null` (drawn as a filler). Headers and folds pass through as rows of their own. A note inside a
 * run of changes (`-b`, `\ No newline at end of file`, `+b`) does not end the run: it follows the
 * run's pairs, so the removal still stands beside its addition.
 */
export function splitDiffRows(rows: readonly DiffRow[]): DiffSplitRow[] {
    const out: DiffSplitRow[] = [];
    let removed: DiffOp[] = [];
    let added: DiffOp[] = [];
    let notes: string[] = [];
    const flush = () => {
        for (let i = 0; i < Math.max(removed.length, added.length); i++) {
            out.push({ kind: 'pair', old: removed[i] ?? null, new: added[i] ?? null });
        }
        for (const text of notes) out.push({ kind: 'meta', text });
        removed = [];
        added = [];
        notes = [];
    };
    for (const row of rows) {
        if (row.kind === 'line' && row.line.kind === 'removed') removed.push(row.line);
        else if (row.kind === 'line' && row.line.kind === 'added') added.push(row.line);
        else if (
            row.kind === 'line' &&
            row.line.kind === 'meta' &&
            removed.length + added.length > 0
        ) {
            notes.push(row.line.text);
        } else {
            flush();
            if (row.kind === 'line' && row.line.kind === 'meta') {
                out.push({ kind: 'meta', text: row.line.text });
            } else if (row.kind === 'line') {
                out.push({ kind: 'pair', old: row.line as DiffOp, new: row.line as DiffOp });
            } else out.push(row);
        }
    }
    flush();
    return out;
}

/** A hunk's header as a unified diff writes it: `@@ -a,b +c,d @@ section`, or as it was given. */
export function formatHunkHeader(hunk: DiffHunk): string {
    if (hunk.header !== undefined) return hunk.header;
    const head = `@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@`;
    return hunk.section ? `${head} ${hunk.section}` : head;
}
