/**
 * A filter over a parsed JSON value, in a small subset of jq. Framework-free, for the JSON viewer's
 * toolbar in both component packages; no library.
 *
 * The subset: identity `.`; a field `.a`, `.a.b`, `."quoted key"`, `.["key"]`; an index `.a[0]`,
 * negative from the end; iteration `.a[]`; recursive descent `..`; a pipe `|`; parentheses
 * around a pipeline; `select(<condition>)`; `keys`; `length`. A condition is `<path> <op>
 * <literal>` with `==`, `!=`, `<`, `<=`, `>`, `>=`, or a bare path read for its truth, combined by
 * `and` and `or` and turned over by `| not`, in parentheses where needed; a path in a condition
 * takes fields and indices only. A literal is a number, a double-quoted string, `true`, `false` or
 * `null`. Everything else jq has (functions, arithmetic, assignment, `?`, slices, object and array
 * construction, the comma, variables, formats, string interpolation) is reported as unsupported,
 * with the position it starts at.
 */
import type { JsonPath } from './jsonLines';
import { countLimit } from './jsonShape';

/** Why an expression could not be read. A stable code: a component maps it to its own wording. */
export type JsonFilterErrorReason =
    /** Something no jq expression has at that place. */
    | 'unexpected'
    /** The expression stops where more is needed. */
    | 'end'
    /** A part of jq this subset does not read. */
    | 'unsupported'
    /** A string that is not closed, or whose escapes are not JSON's. */
    | 'string'
    /** Parentheses nested past `JSON_FILTER_NESTING_LIMIT`. */
    | 'depth';

/** Where an expression could not be read: a 0-based offset into its text, and why. */
export interface JsonFilterError {
    position: number;
    reason: JsonFilterErrorReason;
}

/** A literal a condition compares against. */
export type JsonFilterLiteral = string | number | boolean | null;

/** A comparison a condition makes. */
export type JsonFilterOperator = '==' | '!=' | '<' | '<=' | '>' | '>=';

/** One step of a program, applied to every value the step before it gave. */
export type JsonFilterStep =
    | { kind: 'identity' }
    | { kind: 'field'; key: string }
    | { kind: 'index'; index: number }
    | { kind: 'iterate' }
    | { kind: 'recurse' }
    | { kind: 'select'; condition: JsonFilterCondition }
    | { kind: 'keys' }
    | { kind: 'length' };

/** What `select` asks of a value. A path here holds identity, field and index steps only. */
export type JsonFilterCondition =
    | { kind: 'truthy'; path: JsonFilterStep[] }
    | {
          kind: 'compare';
          path: JsonFilterStep[];
          operator: JsonFilterOperator;
          literal: JsonFilterLiteral;
      }
    | { kind: 'and'; left: JsonFilterCondition; right: JsonFilterCondition }
    | { kind: 'or'; left: JsonFilterCondition; right: JsonFilterCondition }
    | { kind: 'not'; condition: JsonFilterCondition };

/** A read expression: its steps, in order. With no comma in the subset, a program is a line. */
export interface JsonFilterProgram {
    steps: JsonFilterStep[];
}

/** The most results a filter gives by default; past it the output is cut and says so. */
export const JSON_FILTER_RESULT_LIMIT = 1000;

/** The most items any one step of a filter produces; past it the evaluation stops and says so. */
export const JSON_FILTER_WORK_LIMIT = 100_000;

/** How many levels `..` descends below the value it is given, as deep as the viewer draws. */
export const JSON_FILTER_DEPTH_LIMIT = 100;

/** How deeply parentheses may nest in an expression. */
export const JSON_FILTER_NESTING_LIMIT = 32;

type TokenKind =
    | 'dot'
    | 'dotdot'
    | 'lbrack'
    | 'rbrack'
    | 'lparen'
    | 'rparen'
    | 'pipe'
    | 'op'
    | 'ident'
    | 'string'
    | 'number'
    | 'unsupported'
    | 'unexpected'
    | 'end';

interface Token {
    kind: TokenKind;
    start: number;
    end: number;
    text: string;
    value?: string | number;
}

/** Thrown inside the parser and turned into the `error` it returns. */
class Refusal {
    constructor(readonly error: JsonFilterError) {}
}

const refuse = (position: number, reason: JsonFilterErrorReason): never => {
    throw new Refusal({ position, reason });
};

// Characters jq gives a meaning this subset does not read.
const UNSUPPORTED = new Set([
    ',',
    '+',
    '-',
    '*',
    '/',
    '%',
    '?',
    '=',
    '{',
    '}',
    '$',
    '@',
    ':',
    ';',
    '#',
]);

function lex(text: string): Token[] {
    const tokens: Token[] = [];
    let i = 0;
    const push = (kind: TokenKind, start: number, end: number, value?: string | number) =>
        tokens.push({ kind, start, end, text: text.slice(start, end), value });
    while (i < text.length) {
        const c = text[i]!;
        if (/\s/.test(c)) {
            i++;
            continue;
        }
        if (c === '.') {
            if (text[i + 1] === '.') push('dotdot', i, (i += 2));
            else push('dot', i, (i += 1));
            continue;
        }
        if (c === '[' || c === ']' || c === '(' || c === ')') {
            const kinds = { '[': 'lbrack', ']': 'rbrack', '(': 'lparen', ')': 'rparen' } as const;
            push(kinds[c], i, (i += 1));
            continue;
        }
        if (c === '|') {
            if (text[i + 1] === '=') push('unsupported', i, (i += 2));
            else push('pipe', i, (i += 1));
            continue;
        }
        const two = text.slice(i, i + 2);
        if (two === '==' || two === '!=' || two === '<=' || two === '>=') {
            push('op', i, (i += 2));
            continue;
        }
        if (c === '<' || c === '>') {
            push('op', i, (i += 1));
            continue;
        }
        if (c === '"') {
            const start = i;
            let j = i + 1;
            while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
            if (j >= text.length) refuse(start, 'string');
            const raw = text.slice(start, j + 1);
            if (/(^|[^\\])(\\\\)*\\\(/.test(raw)) refuse(start, 'unsupported');
            let decoded: string;
            try {
                decoded = JSON.parse(raw) as string;
            } catch {
                return refuse(start, 'string');
            }
            push('string', start, (i = j + 1), decoded);
            continue;
        }
        const number = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
        if (number && (c !== '-' || /\d/.test(text[i + 1] ?? ''))) {
            push('number', i, (i += number[0].length), Number(number[0]));
            continue;
        }
        const ident = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i));
        if (ident) {
            push('ident', i, (i += ident[0].length));
            continue;
        }
        push(UNSUPPORTED.has(c) ? 'unsupported' : 'unexpected', i, (i += 1));
    }
    push('end', text.length, text.length);
    return tokens;
}

class Parser {
    private at = 0;

    constructor(private readonly tokens: Token[]) {}

    private peek(ahead = 0): Token {
        return this.tokens[Math.min(this.at + ahead, this.tokens.length - 1)]!;
    }

    private next(): Token {
        const token = this.peek();
        if (this.at < this.tokens.length - 1) this.at++;
        return token;
    }

    /** Refuses `token` for its kind: the end as unfinished, a jq part as unsupported. */
    private fail(token: Token): never {
        if (token.kind === 'end') return refuse(token.start, 'end');
        if (token.kind === 'unsupported') return refuse(token.start, 'unsupported');
        return refuse(token.start, 'unexpected');
    }

    private expect(kind: TokenKind): Token {
        const token = this.peek();
        if (token.kind !== kind) this.fail(token);
        return this.next();
    }

    program(): JsonFilterProgram {
        const steps = this.pipeline(0);
        const rest = this.peek();
        if (rest.kind !== 'end') {
            // A comparison, a number or a name after a whole term is jq this subset does not read.
            if (rest.kind === 'op' || rest.kind === 'number' || rest.kind === 'string')
                refuse(rest.start, 'unsupported');
            this.fail(rest);
        }
        return { steps };
    }

    private pipeline(depth: number): JsonFilterStep[] {
        const steps = this.term(depth);
        while (this.peek().kind === 'pipe') {
            this.next();
            steps.push(...this.term(depth));
        }
        return steps;
    }

    private term(depth: number): JsonFilterStep[] {
        const token = this.peek();
        if (token.kind === 'dotdot') {
            this.next();
            const steps: JsonFilterStep[] = [{ kind: 'recurse' }];
            this.postfix(steps, token, false);
            return steps;
        }
        if (token.kind === 'dot') {
            this.next();
            const steps = this.afterDot(token, true);
            this.postfix(steps, this.tokens[this.at - 1]!, true);
            return steps;
        }
        if (token.kind === 'lparen') {
            if (depth >= JSON_FILTER_NESTING_LIMIT) refuse(token.start, 'depth');
            this.next();
            const steps = this.pipeline(depth + 1);
            this.expect('rparen');
            this.postfix(steps, this.tokens[this.at - 1]!, true);
            return steps;
        }
        if (token.kind === 'ident') {
            if (token.text === 'select') {
                this.next();
                this.expect('lparen');
                const condition = this.condition(depth + 1);
                this.expect('rparen');
                return [{ kind: 'select', condition }];
            }
            if (token.text === 'keys' || token.text === 'length') {
                this.next();
                return [{ kind: token.text }];
            }
            if (token.text === 'and' || token.text === 'or')
                this.fail({ ...token, kind: 'unexpected' });
            // Any other name is a jq function, keyword or literal this subset does not read.
            return refuse(token.start, 'unsupported');
        }
        if (token.kind === 'lbrack' || token.kind === 'number' || token.kind === 'string')
            return refuse(token.start, 'unsupported');
        return this.fail(token);
    }

    /**
     * What follows a dot that starts a term or continues one: a name or a string written straight
     * after it, a bracket, or nothing (identity, where the dot starts the term).
     */
    private afterDot(dot: Token, starts: boolean): JsonFilterStep[] {
        const token = this.peek();
        if ((token.kind === 'ident' || token.kind === 'string') && token.start === dot.end) {
            this.next();
            return [
                {
                    kind: 'field',
                    key: token.kind === 'string' ? (token.value as string) : token.text,
                },
            ];
        }
        if (token.kind === 'lbrack' && token.start === dot.end) return [this.bracket()];
        if (starts) return [{ kind: 'identity' }];
        return this.fail(token);
    }

    /** Brackets and dotted names written straight after a term. */
    private postfix(steps: JsonFilterStep[], last: Token, dots: boolean): void {
        let previous = last;
        for (;;) {
            const token = this.peek();
            if (token.start !== previous.end) return;
            if (token.kind === 'lbrack') steps.push(this.bracket());
            else if (token.kind === 'dot' && dots) {
                this.next();
                steps.push(...this.afterDot(token, false));
            } else return;
            previous = this.tokens[this.at - 1]!;
        }
    }

    /** `[]`, `[n]` or `["key"]`; a slice or an expression inside is unsupported. */
    private bracket(): JsonFilterStep {
        this.expect('lbrack');
        const token = this.peek();
        if (token.kind === 'rbrack') {
            this.next();
            return { kind: 'iterate' };
        }
        if (token.kind === 'number' || token.kind === 'string') {
            this.next();
            const close = this.peek();
            if (close.kind !== 'rbrack') {
                if (close.kind === 'unsupported') refuse(close.start, 'unsupported');
                this.fail(close);
            }
            if (token.kind === 'number' && !Number.isInteger(token.value))
                refuse(token.start, 'unsupported');
            this.next();
            return token.kind === 'number'
                ? { kind: 'index', index: token.value as number }
                : { kind: 'field', key: token.value as string };
        }
        if (token.kind === 'end') return refuse(token.start, 'end');
        if (token.kind === 'unexpected') return refuse(token.start, 'unexpected');
        return refuse(token.start, 'unsupported');
    }

    private condition(depth: number): JsonFilterCondition {
        if (depth > JSON_FILTER_NESTING_LIMIT) refuse(this.peek().start, 'depth');
        let condition = this.or(depth);
        while (this.peek().kind === 'pipe') {
            this.next();
            const token = this.peek();
            if (token.kind === 'ident' && token.text === 'not') {
                this.next();
                condition = { kind: 'not', condition };
            } else if (token.kind === 'end') refuse(token.start, 'end');
            else refuse(token.start, 'unsupported');
        }
        return condition;
    }

    private or(depth: number): JsonFilterCondition {
        let left = this.and(depth);
        while (this.peek().kind === 'ident' && this.peek().text === 'or') {
            this.next();
            left = { kind: 'or', left, right: this.and(depth) };
        }
        return left;
    }

    private and(depth: number): JsonFilterCondition {
        let left = this.comparison(depth);
        while (this.peek().kind === 'ident' && this.peek().text === 'and') {
            this.next();
            left = { kind: 'and', left, right: this.comparison(depth) };
        }
        return left;
    }

    private comparison(depth: number): JsonFilterCondition {
        const token = this.peek();
        if (token.kind === 'lparen') {
            if (depth >= JSON_FILTER_NESTING_LIMIT) refuse(token.start, 'depth');
            this.next();
            const inner = this.condition(depth + 1);
            this.expect('rparen');
            return inner;
        }
        if (token.kind !== 'dot') {
            if (token.kind === 'end') refuse(token.start, 'end');
            if (token.kind === 'unexpected' || token.kind === 'rparen')
                refuse(token.start, 'unexpected');
            // `..`, a literal on the left, a function or a construction: jq, but not this subset.
            refuse(token.start, 'unsupported');
        }
        this.next();
        const path = this.afterDot(token, true);
        let previous = this.tokens[this.at - 1]!;
        for (;;) {
            const next = this.peek();
            if (next.start !== previous.end || (next.kind !== 'lbrack' && next.kind !== 'dot'))
                break;
            if (next.kind === 'lbrack') {
                const step = this.bracket();
                if (step.kind === 'iterate') refuse(next.start, 'unsupported');
                path.push(step);
            } else {
                this.next();
                path.push(...this.afterDot(next, false));
            }
            previous = this.tokens[this.at - 1]!;
        }
        const op = this.peek();
        if (op.kind !== 'op') return { kind: 'truthy', path };
        this.next();
        return {
            kind: 'compare',
            path,
            operator: op.text as JsonFilterOperator,
            literal: this.literal(),
        };
    }

    private literal(): JsonFilterLiteral {
        const token = this.peek();
        if (token.kind === 'number' || token.kind === 'string') {
            this.next();
            return token.value as string | number;
        }
        if (token.kind === 'ident' && ['true', 'false', 'null'].includes(token.text)) {
            this.next();
            return token.text === 'null' ? null : token.text === 'true';
        }
        if (token.kind === 'end') return refuse(token.start, 'end');
        if (token.kind === 'unexpected' || token.kind === 'rparen')
            return refuse(token.start, 'unexpected');
        // A path or a function on the right: jq compares two filters, this subset a literal.
        return refuse(token.start, 'unsupported');
    }
}

/**
 * Reads `text` as an expression of the subset the module's header describes: a program, or
 * `{ error }` with the 0-based offset where reading stopped and a stable reason. An empty or blank
 * text is unfinished (`end`): a viewer treats it as no filter before it gets here. Never throws.
 */
export function parseJsonFilter(text: string): JsonFilterProgram | { error: JsonFilterError } {
    try {
        return new Parser(lex(text)).program();
    } catch (thrown) {
        if (thrown instanceof Refusal) return { error: thrown.error };
        throw thrown;
    }
}

/** A value a filter gave, with its path in the value filtered when it is a part of it. */
export interface JsonFilterResult {
    value: unknown;
    /** Absent for a value the filter made (`keys`, `length`), which is no part of the document. */
    path?: JsonPath;
}

export interface JsonFilterOptions {
    /**
     * Whether the value at a path is masked. A masked value is a result like any other, with its
     * path, so a viewer draws it masked; but nothing reads into it (no field, index, iteration,
     * descent, `keys` or `length` of it gives a result), and a condition that reads it is false,
     * whatever its operator, `not` and `or` included.
     */
    isMasked?: (path: JsonPath, value: unknown) => boolean;
    /**
     * The most results in the output; `JSON_FILTER_RESULT_LIMIT` by default, and when it is not a
     * number. Under 0 it is 0; a fraction is cut to its whole part.
     */
    limit?: number;
}

/** What a filter gave: its results in order, and whether it was cut at either limit. */
export interface JsonFilterOutput {
    results: JsonFilterResult[];
    truncated: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

/** The indexes of an array's items that are there: a hole in a sparse array is left out. */
function presentIndexes(v: readonly unknown[]): number[] {
    const out: number[] = [];
    for (let index = 0; index < v.length; index++) if (index in v) out.push(index);
    return out;
}

/** A value as JSON reads it: `undefined` is `null`. */
const plain = (value: unknown): unknown => (value === undefined ? null : value);

/** jq's order of kinds: null, false, true, numbers, strings, arrays, objects. */
function rank(value: unknown): number {
    if (value === null || value === undefined) return 0;
    if (value === false) return 1;
    if (value === true) return 2;
    if (typeof value === 'number' || typeof value === 'bigint') return 3;
    if (typeof value === 'string') return 4;
    if (Array.isArray(value)) return 5;
    return 6;
}

/** Compares a value with a literal, in jq's order; a literal is never an array or an object. */
function compare(value: unknown, literal: JsonFilterLiteral): number {
    const a = rank(value);
    const b = rank(literal);
    if (a !== b) return a - b;
    if (a === 3) return Number(value) - (literal as number);
    if (a === 4) return value === literal ? 0 : (value as string) < (literal as string) ? -1 : 1;
    return 0;
}

/** A masked operand: the condition it is read in is false as a whole. */
const MASKED = Symbol('masked');

/**
 * Runs a program over `value`, synchronously and bounded: at most `limit` results in the output,
 * at most `JSON_FILTER_WORK_LIMIT` items from any one step before it (`truncated` says either cut
 * something), `..` no deeper than `JSON_FILTER_DEPTH_LIMIT` levels and never round a cycle. A runtime miss gives no result for its branch, as jq does with `?`: a field
 * of anything but an object or `null`, an index of anything but an array or `null`, iteration of
 * anything but an array or an object, `keys` of anything but those two, `length` of a boolean; a
 * condition that misses is false. As in jq, an absent key, and an index past the end, give `null`,
 * and `null` gives `null` for a field or an index and `0` for its length. A hole in a sparse
 * array is left out of `.[]`, `..`, `keys` and `length`, as the viewer leaves it out; an index
 * still reads one, as `null`. Masks: see `JsonFilterOptions.isMasked`.
 */
export function evaluateJsonFilter(
    program: JsonFilterProgram,
    value: unknown,
    options: JsonFilterOptions = {},
): JsonFilterOutput {
    const limit = countLimit(options.limit, JSON_FILTER_RESULT_LIMIT);
    const work = Math.max(limit, JSON_FILTER_WORK_LIMIT);
    const isMasked = options.isMasked ?? (() => false);
    const masked = (item: JsonFilterResult) =>
        item.path !== undefined && isMasked(item.path, item.value);
    const child = (item: JsonFilterResult, key: string | number, next: unknown) => ({
        value: next,
        path: item.path && [...item.path, key],
    });
    let truncated = false;

    // One field or index step: a result, or nothing for a miss.
    const access = (item: JsonFilterResult, step: JsonFilterStep): JsonFilterResult | undefined => {
        const v = item.value;
        if (step.kind === 'identity') return item;
        if (masked(item)) return undefined;
        if (step.kind === 'field') {
            if (v === null || v === undefined) return child(item, step.key, null);
            if (!isRecord(v)) return undefined;
            return child(
                item,
                step.key,
                Object.prototype.hasOwnProperty.call(v, step.key) ? plain(v[step.key]) : null,
            );
        }
        if (step.kind === 'index') {
            if (v === null || v === undefined) return child(item, step.index, null);
            if (!Array.isArray(v)) return undefined;
            const index = step.index < 0 ? v.length + step.index : step.index;
            return child(item, index < 0 ? step.index : index, plain(v[index]));
        }
        return undefined;
    };

    const test = (
        item: JsonFilterResult,
        condition: JsonFilterCondition,
    ): boolean | typeof MASKED => {
        if (condition.kind === 'and' || condition.kind === 'or') {
            const left = test(item, condition.left);
            if (left === MASKED) return MASKED;
            const right = test(item, condition.right);
            if (right === MASKED) return MASKED;
            return condition.kind === 'and' ? left && right : left || right;
        }
        if (condition.kind === 'not') {
            const inner = test(item, condition.condition);
            return inner === MASKED ? MASKED : !inner;
        }
        let operand: JsonFilterResult | undefined = item;
        for (const step of condition.path) {
            if (!operand) break;
            if (step.kind !== 'identity' && masked(operand)) return MASKED;
            operand = access(operand, step);
        }
        if (!operand) return false;
        if (masked(operand)) return MASKED;
        if (condition.kind === 'truthy')
            return operand.value !== null && operand.value !== undefined && operand.value !== false;
        const order = compare(operand.value, condition.literal);
        switch (condition.operator) {
            case '==':
                return order === 0;
            case '!=':
                return order !== 0;
            case '<':
                return order < 0;
            case '<=':
                return order <= 0;
            case '>':
                return order > 0;
            default:
                return order >= 0;
        }
    };

    let items: JsonFilterResult[] = [{ value, path: [] }];
    for (const step of program.steps) {
        const out: JsonFilterResult[] = [];
        const push = (item: JsonFilterResult): boolean => {
            if (out.length >= work) {
                truncated = true;
                return false;
            }
            out.push(item);
            return true;
        };
        for (const item of items) {
            if (truncated && out.length >= work) break;
            const v = item.value;
            if (step.kind === 'select') {
                if (test(item, step.condition) === true && !push(item)) break;
                continue;
            }
            if (step.kind === 'recurse') {
                if (!descend(item, push)) break;
                continue;
            }
            if (step.kind === 'identity' || step.kind === 'field' || step.kind === 'index') {
                const result = access(item, step);
                if (result && !push(result)) break;
                continue;
            }
            if (masked(item)) continue;
            if (step.kind === 'iterate') {
                let full = false;
                if (Array.isArray(v)) {
                    // A hole is left out, as the viewer leaves it out; the walk stops at the bound.
                    for (let index = 0; index < v.length; index++) {
                        if (!(index in v)) continue;
                        if (!push(child(item, index, plain(v[index])))) {
                            full = true;
                            break;
                        }
                    }
                } else if (isRecord(v)) {
                    for (const [key, entry] of Object.entries(v)) {
                        if (!push(child(item, key, plain(entry)))) {
                            full = true;
                            break;
                        }
                    }
                }
                if (full) break;
                continue;
            }
            if (step.kind === 'keys') {
                const keys = Array.isArray(v)
                    ? presentIndexes(v)
                    : isRecord(v)
                      ? Object.keys(v).sort()
                      : undefined;
                if (keys && !push({ value: keys })) break;
                continue;
            }
            // `length`.
            const length =
                v === null || v === undefined
                    ? 0
                    : typeof v === 'string'
                      ? [...v].length
                      : Array.isArray(v)
                        ? presentIndexes(v).length
                        : typeof v === 'number'
                          ? Math.abs(v)
                          : isRecord(v)
                            ? Object.keys(v).length
                            : undefined;
            if (length !== undefined && !push({ value: length })) break;
        }
        items = out;
    }
    if (items.length > limit) return { results: items.slice(0, limit), truncated: true };
    return { results: items, truncated };

    /**
     * `..`: the value and everything below it, in document order, iteratively. A masked value is
     * given and not entered, a cycle is not entered again, and nothing deeper than the limit is.
     */
    function descend(item: JsonFilterResult, push: (item: JsonFilterResult) => boolean): boolean {
        const onStack = new Set<unknown>();
        const stack: {
            node: unknown;
            entries: [string | number, unknown][];
            index: number;
            parent: JsonFilterResult;
        }[] = [];
        const enter = (current: JsonFilterResult, depth: number): boolean => {
            if (!push(current)) return false;
            const v = current.value;
            if (masked(current) || depth >= JSON_FILTER_DEPTH_LIMIT) return true;
            if (!Array.isArray(v) && !isRecord(v)) return true;
            if (onStack.has(v)) return true;
            const entries: [string | number, unknown][] = [];
            if (Array.isArray(v)) v.forEach((entry, index) => entries.push([index, entry]));
            else entries.push(...Object.entries(v));
            onStack.add(v);
            stack.push({ node: v, entries, index: 0, parent: current });
            return true;
        };
        if (!enter(item, 0)) return false;
        while (stack.length > 0) {
            const top = stack[stack.length - 1]!;
            if (top.index >= top.entries.length) {
                stack.pop();
                onStack.delete(top.node);
                continue;
            }
            const [key, entry] = top.entries[top.index++]!;
            if (onStack.has(entry)) continue;
            if (!enter(child(top.parent, key, plain(entry)), stack.length)) return false;
        }
        return true;
    }
}

/** A JSON viewer's filter, as it reports it (Vue `filter-state`, React `onFilterState`). */
export interface JsonViewerFilterState {
    /** Whether the expression reads; an empty one does. */
    valid: boolean;
    /** Where and why it does not. */
    error: JsonFilterError | null;
    /** How many results the drawn view holds: the last valid expression's; `null` with none. */
    results: number | null;
    /** Whether that view was cut, at `JSON_FILTER_RESULT_LIMIT` or `JSON_FILTER_WORK_LIMIT`. */
    truncated: boolean;
}
