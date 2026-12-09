/**
 * A parsed JSON value as the lines a viewer draws, with its paths, folds and masks. Framework-free,
 * for the JSON viewer of both component packages.
 */

/** The keys and indices from the root to a value; the root is `[]`. */
export type JsonPath = (string | number)[];

/** Whether the value at a path is masked: never drawn, never copied. */
export type JsonViewerMask = (path: JsonPath, value: unknown) => boolean;

/** A run of a line's text, by what it draws. */
export interface JsonToken {
    kind: 'key' | 'string' | 'number' | 'punct' | 'count' | 'masked' | 'circular';
    text: string;
}

/** One line of the drawn document. */
export interface JsonLine {
    path: JsonPath;
    depth: number;
    tokens: JsonToken[];
    /** A non-empty object or array: whether its children are drawn. */
    fold?: 'open' | 'closed';
    /** A folded node's size. */
    count?: { kind: 'items' | 'keys'; n: number };
    /** Whether the line offers "Copy value": never on a masked value or above one. */
    copyValue: boolean;
    /** Whether the line offers "Copy path": every line but a closing bracket and the root. */
    copyPath: boolean;
    /** The value a "Copy value" copies, set only where `copyValue` is true. */
    value?: unknown;
    /** A closing bracket's line. */
    closing?: boolean;
}

export interface JsonLinesOptions {
    /** The formatted paths (`formatJsonPath`) of the nodes that are folded. */
    collapsed: ReadonlySet<string>;
    /** Whether the value at a path is never drawn. Called once per node it can reach. */
    isMasked: (path: JsonPath, value: unknown) => boolean;
    /** A folded node's count; English by default ("1 item", "4 keys"). */
    countText?: (count: { kind: 'items' | 'keys'; n: number }) => string;
    /** A masked value's word; "hidden" by default. */
    maskedText?: string;
    /** A cycle's words; "circular reference" by default. */
    circularText?: string;
}

const englishCount = ({ kind, n }: { kind: 'items' | 'keys'; n: number }) =>
    kind === 'items' ? (n === 1 ? '1 item' : `${n} items`) : n === 1 ? '1 key' : `${n} keys`;

type Leaf = { kind: 'string' | 'number'; text: string };
type Shape =
    | { kind: 'leaf'; leaf: Leaf }
    | { kind: 'object'; entries: [string, unknown][] }
    | { kind: 'array'; items: unknown[] }
    | { kind: 'skip' };

/** What `JSON.stringify` would make of a value, as a shape to draw. `skip` is left out of an object. */
function shapeOf(value: unknown, inArray: boolean): Shape {
    let v = value;
    if (
        v !== null &&
        typeof v === 'object' &&
        typeof (v as { toJSON?: unknown }).toJSON === 'function'
    ) {
        v = (v as { toJSON: () => unknown }).toJSON();
    }
    if (v === undefined || typeof v === 'function' || typeof v === 'symbol') {
        return inArray
            ? { kind: 'leaf', leaf: { kind: 'number', text: 'null' } }
            : { kind: 'skip' };
    }
    if (v === null) return { kind: 'leaf', leaf: { kind: 'number', text: 'null' } };
    if (typeof v === 'string')
        return { kind: 'leaf', leaf: { kind: 'string', text: JSON.stringify(v) } };
    if (typeof v === 'number') {
        return {
            kind: 'leaf',
            leaf: { kind: 'number', text: Number.isFinite(v) ? String(v) : 'null' },
        };
    }
    if (typeof v === 'bigint' || typeof v === 'boolean') {
        return { kind: 'leaf', leaf: { kind: 'number', text: String(v) } };
    }
    if (Array.isArray(v)) return { kind: 'array', items: v };
    return { kind: 'object', entries: Object.entries(v as Record<string, unknown>) };
}

/** The drawn children of a container: an object's entries that are not left out. */
function childrenOf(shape: Shape): [string | number, unknown][] {
    if (shape.kind === 'array') return shape.items.map((item, index) => [index, item]);
    if (shape.kind === 'object') {
        return shape.entries.filter(([, value]) => shapeOf(value, false).kind !== 'skip');
    }
    return [];
}

/**
 * The lines of `value`, as a viewer draws it: one per key or item, a folded node on one line with
 * its count, a masked value as its word. A masked value is never read beyond the `isMasked` call,
 * and a masked node is not descended. A folded node's children are not drawn, but they are walked
 * for the mask check, so that `copyValue` is false on every line whose subtree holds a masked value
 * or a cycle, folded or not: the clipboard never carries what the page does not show.
 */
export function jsonLines(value: unknown, options: JsonLinesOptions): JsonLine[] {
    const countText = options.countText ?? englishCount;
    const maskedText = options.maskedText ?? 'hidden';
    const circularText = options.circularText ?? 'circular reference';
    const lines: JsonLine[] = [];
    const ancestors: unknown[] = [];

    // Walks a folded subtree for the mask check only; true when it holds a masked value or a cycle.
    const hides = (node: unknown, path: JsonPath): boolean => {
        const shape = shapeOf(node, true);
        if (shape.kind !== 'object' && shape.kind !== 'array') return false;
        if (ancestors.includes(node)) return true;
        ancestors.push(node);
        let hidden = false;
        for (const [key, child] of childrenOf(shape)) {
            const childPath = [...path, key];
            if (options.isMasked(childPath, child) || hides(child, childPath)) {
                hidden = true;
                break;
            }
        }
        ancestors.pop();
        return hidden;
    };

    // Draws a node and answers whether it hides anything (a masked value or a cycle).
    const draw = (
        node: unknown,
        path: JsonPath,
        depth: number,
        key: string | undefined,
        last: boolean,
        inArray: boolean,
    ): boolean => {
        const prefix: JsonToken[] =
            key === undefined
                ? []
                : [
                      { kind: 'key', text: JSON.stringify(key) },
                      { kind: 'punct', text: ': ' },
                  ];
        const comma: JsonToken[] = last ? [] : [{ kind: 'punct', text: ',' }];
        const root = path.length === 0;
        const line: JsonLine = { path, depth, tokens: prefix, copyValue: false, copyPath: !root };
        lines.push(line);

        if (options.isMasked(path, node)) {
            line.tokens = [...prefix, { kind: 'masked', text: maskedText }, ...comma];
            return true;
        }
        const shape = shapeOf(node, inArray);
        if (shape.kind === 'leaf' || shape.kind === 'skip') {
            const leaf =
                shape.kind === 'leaf' ? shape.leaf : { kind: 'number' as const, text: 'null' };
            line.tokens = [...prefix, leaf, ...comma];
            line.copyValue = true;
            line.value = node;
            return false;
        }
        if (ancestors.includes(node)) {
            line.tokens = [...prefix, { kind: 'circular', text: circularText }, ...comma];
            return true;
        }
        const [open, close] = shape.kind === 'array' ? ['[', ']'] : ['{', '}'];
        const children = childrenOf(shape);
        if (children.length === 0) {
            line.tokens = [...prefix, { kind: 'punct', text: open + close }, ...comma];
            line.copyValue = true;
            line.value = node;
            return false;
        }
        let hidden = false;
        if (options.collapsed.has(formatJsonPath(path))) {
            const count = {
                kind: shape.kind === 'array' ? ('items' as const) : ('keys' as const),
                n: children.length,
            };
            line.fold = 'closed';
            line.count = count;
            line.tokens = [
                ...prefix,
                { kind: 'punct', text: `${open}…${close}` },
                { kind: 'punct', text: ' ' },
                { kind: 'count', text: countText(count) },
                ...comma,
            ];
            hidden = hides(node, path);
        } else {
            line.fold = 'open';
            line.tokens = [...prefix, { kind: 'punct', text: open }];
            ancestors.push(node);
            children.forEach(([childKey, child], index) => {
                const childHidden = draw(
                    child,
                    [...path, childKey],
                    depth + 1,
                    typeof childKey === 'string' ? childKey : undefined,
                    index === children.length - 1,
                    shape.kind === 'array',
                );
                hidden = hidden || childHidden;
            });
            ancestors.pop();
            lines.push({
                path,
                depth,
                tokens: [{ kind: 'punct', text: close }, ...comma],
                copyValue: false,
                copyPath: false,
                closing: true,
            });
        }
        if (!hidden) {
            line.copyValue = true;
            line.value = node;
        }
        return hidden;
    };

    draw(value, [], 0, undefined, true, true);
    return lines;
}

// A key written bare: no `.`, `[`, `]`, `"` or whitespace, not empty and not all digits.
const BARE = /^[^.[\]"\s]+$/;

/**
 * A path as text: segments joined with `.`, an index as its digits (`parts.0`), and a key that
 * holds `.`, `[`, `]`, `"` or whitespace, or is empty or all digits, as `["…"]` in JSON string
 * escaping (`labour["rate.eur"]`). The root is the empty string.
 */
export function formatJsonPath(path: readonly (string | number)[]): string {
    let out = '';
    for (const segment of path) {
        if (typeof segment === 'number') out += (out === '' ? '' : '.') + String(segment);
        else if (BARE.test(segment) && !/^\d+$/.test(segment))
            out += (out === '' ? '' : '.') + segment;
        else out += `[${JSON.stringify(segment)}]`;
    }
    return out;
}

/**
 * Reads `formatJsonPath`'s form back: a bare all-digit segment is an index, `*` as a whole bare
 * segment matches any one key or index, and a bracketed segment is a key. Throws on a bracket that
 * is not a JSON string.
 */
export function parseJsonPath(text: string): (string | number | '*')[] {
    const out: (string | number | '*')[] = [];
    let i = 0;
    while (i < text.length) {
        if (text[i] === '.') {
            i++;
            continue;
        }
        if (text[i] === '[') {
            let j = i + 2;
            while (
                j < text.length &&
                !(text[j] === '"' && text[j - 1] !== '\\' && text[j + 1] === ']')
            )
                j++;
            out.push(JSON.parse(text.slice(i + 1, j + 1)) as string);
            i = j + 2;
            continue;
        }
        let j = i;
        while (j < text.length && text[j] !== '.' && text[j] !== '[') j++;
        const segment = text.slice(i, j);
        out.push(/^\d+$/.test(segment) ? Number(segment) : segment);
        i = j;
    }
    return out;
}

/** Whether `path` is the one `pattern` names, `*` standing for any one key or index. */
export function matchJsonPath(
    pattern: readonly (string | number | '*')[],
    path: readonly (string | number)[],
): boolean {
    return (
        pattern.length === path.length &&
        pattern.every((segment, i) => segment === '*' || segment === path[i])
    );
}

/**
 * The folds a viewer starts with: the paths given, in `formatJsonPath`'s form, or every non-empty
 * object and array at `initially` levels below the root or deeper (`0` folds the root, `1` every
 * node below it). Nothing for `undefined`.
 */
export function initialCollapsed(
    value: unknown,
    initially: readonly string[] | number | undefined,
): Set<string> {
    const out = new Set<string>();
    if (initially === undefined) return out;
    if (typeof initially !== 'number') {
        for (const path of initially)
            out.add(formatJsonPath(parseJsonPath(path) as (string | number)[]));
        return out;
    }
    const seen: unknown[] = [];
    const walk = (node: unknown, path: JsonPath) => {
        const shape = shapeOf(node, true);
        if (shape.kind !== 'object' && shape.kind !== 'array') return;
        if (seen.includes(node)) return;
        const children = childrenOf(shape);
        if (children.length === 0) return;
        if (path.length >= initially) out.add(formatJsonPath(path));
        seen.push(node);
        for (const [key, child] of children) walk(child, [...path, key]);
        seen.pop();
    };
    walk(value, []);
    return out;
}

/**
 * What "Copy value" writes: a string's raw text, anything else as JSON indented by two spaces, drawn
 * as the viewer draws it (a `bigint` as its digits, `NaN` as `null`).
 */
export function jsonText(value: unknown): string {
    if (typeof value === 'string') return value;
    const write = (node: unknown, indent: string, inArray: boolean): string => {
        const shape = shapeOf(node, inArray);
        if (shape.kind === 'leaf') return shape.leaf.text;
        if (shape.kind === 'skip') return 'null';
        const children = childrenOf(shape);
        const [open, close] = shape.kind === 'array' ? ['[', ']'] : ['{', '}'];
        if (children.length === 0) return open + close;
        const inner = indent + '  ';
        const parts = children.map(
            ([key, child]) =>
                inner +
                (typeof key === 'string' ? `${JSON.stringify(key)}: ` : '') +
                write(child, inner, shape.kind === 'array'),
        );
        return `${open}\n${parts.join(',\n')}\n${indent}${close}`;
    };
    return write(value, '', true);
}
