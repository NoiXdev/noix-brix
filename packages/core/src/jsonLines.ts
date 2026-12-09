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
    kind: 'key' | 'string' | 'number' | 'punct' | 'count' | 'masked' | 'circular' | 'deep';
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
    /**
     * Whether the line offers "Copy value": never on a masked value or above one, never on a cycle
     * or above one, and never on an empty string (there is nothing to copy).
     */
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
    /**
     * Whether the value at a path is never drawn. Called once per node it can reach, folded or
     * drawn, so a counting or logging predicate sees nodes that are never on screen. A throw
     * propagates: the render fails, which hides everything.
     */
    isMasked: (path: JsonPath, value: unknown) => boolean;
    /** A folded node's count; English by default ("1 item", "4 keys"). */
    countText?: (count: { kind: 'items' | 'keys'; n: number }) => string;
    /** A masked value's word; "hidden" by default. */
    maskedText?: string;
    /** A cycle's words; "circular reference" by default. */
    circularText?: string;
    /** The words beside a node nested past the drawn depth; "nested too deep to show" by default. */
    deepText?: string;
}

/**
 * The deepest level a viewer draws, 100: a non-empty object or array at this depth below the root
 * is one line, its brackets and `deepText`, with no fold. Its subtree is still walked for the mask
 * check, and Copy value writes it (`jsonText`, on one line past this depth).
 */
const JSON_DRAWN_DEPTH = 100;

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

/**
 * The drawn children of a container: an object's entries that are not left out, and an array's
 * items that are there. A hole in a sparse array is left out (`forEach` visits no hole), as the
 * viewer drew it before; the items after it keep their own index.
 */
function childrenOf(shape: Shape): [string | number, unknown][] {
    if (shape.kind === 'array') {
        const items: [number, unknown][] = [];
        shape.items.forEach((item, index) => items.push([index, item]));
        return items;
    }
    if (shape.kind === 'object') {
        return shape.entries.filter(([, value]) => shapeOf(value, false).kind !== 'skip');
    }
    return [];
}

/** A container being walked: its children and how far the walk has come. */
interface Walk {
    node: unknown;
    children: [string | number, unknown][];
    index: number;
}

/**
 * Whether the subtree under `node` (at `path`) holds a masked value or a cycle. Iterative, one
 * frame per level, so a nesting of any depth answers without a call per level. `onStack` holds the
 * containers above `node` and is left as it was found.
 */
function holdsHidden(
    node: unknown,
    path: JsonPath,
    isMasked: (path: JsonPath, value: unknown) => boolean,
    onStack: Set<unknown>,
): boolean {
    const shape = shapeOf(node, true);
    if (shape.kind !== 'object' && shape.kind !== 'array') return false;
    if (onStack.has(node)) return true;
    const here = [...path];
    const stack: Walk[] = [{ node, children: childrenOf(shape), index: 0 }];
    onStack.add(node);
    let hidden = false;
    while (stack.length > 0 && !hidden) {
        const top = stack[stack.length - 1]!;
        if (top.index >= top.children.length) {
            stack.pop();
            onStack.delete(top.node);
            here.pop();
            continue;
        }
        const [key, child] = top.children[top.index++]!;
        here.push(key);
        if (isMasked([...here], child)) {
            hidden = true;
            break;
        }
        const childShape = shapeOf(child, true);
        if (childShape.kind === 'object' || childShape.kind === 'array') {
            if (onStack.has(child)) {
                hidden = true;
                break;
            }
            onStack.add(child);
            stack.push({ node: child, children: childrenOf(childShape), index: 0 });
        } else here.pop();
    }
    // Leave `onStack` as it was found: what the walk added is taken out again.
    for (const frame of stack) onStack.delete(frame.node);
    return hidden;
}

/** An open container being drawn: its first line, its children and what it hides so far. */
interface Draw extends Walk {
    line: JsonLine;
    path: JsonPath;
    depth: number;
    isArray: boolean;
    close: string;
    comma: JsonToken[];
    hidden: boolean;
}

/**
 * The lines of `value`, as a viewer draws it: one per key or item, a folded node on one line with
 * its count, a masked value as its word, and a container nested 100 levels down as
 * one line that says it is nested too deep. A masked node is not descended and its value is never
 * drawn; what is read of it is what `isMasked` is given and what `JSON.stringify` would read to
 * decide whether it is left out (its parent's `Object.entries` runs its getter, and a `toJSON` it
 * has runs once). A folded node's children are not drawn, but they are walked for the mask check,
 * so that `copyValue` is false on every line whose subtree holds a masked value or a cycle, folded
 * or not: the clipboard never carries what the page does not show. Every walk is iterative, so a
 * nesting thousands of levels deep draws without a call per level.
 */
export function jsonLines(value: unknown, options: JsonLinesOptions): JsonLine[] {
    const countText = options.countText ?? englishCount;
    const maskedText = options.maskedText ?? 'hidden';
    const circularText = options.circularText ?? 'circular reference';
    const deepText = options.deepText ?? 'nested too deep to show';
    const lines: JsonLine[] = [];
    const onStack = new Set<unknown>();
    const stack: Draw[] = [];

    // Draws a node: a finished line and whether it hides anything, or an open container to walk.
    const visit = (
        node: unknown,
        path: JsonPath,
        depth: number,
        key: string | undefined,
        last: boolean,
        inArray: boolean,
    ): boolean | Draw => {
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
            // An empty string has nothing to copy, and the copy would only fail.
            if (node !== '') {
                line.copyValue = true;
                line.value = node;
            }
            return false;
        }
        if (onStack.has(node)) {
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
        const finish = (hidden: boolean): boolean => {
            if (!hidden) {
                line.copyValue = true;
                line.value = node;
            }
            return hidden;
        };
        if (depth >= JSON_DRAWN_DEPTH) {
            line.tokens = [
                ...prefix,
                { kind: 'punct', text: `${open}…${close}` },
                { kind: 'punct', text: ' ' },
                { kind: 'deep', text: deepText },
                ...comma,
            ];
            return finish(holdsHidden(node, path, options.isMasked, onStack));
        }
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
            return finish(holdsHidden(node, path, options.isMasked, onStack));
        }
        line.fold = 'open';
        line.tokens = [...prefix, { kind: 'punct', text: open }];
        return {
            node,
            children,
            index: 0,
            line,
            path,
            depth,
            isArray: shape.kind === 'array',
            close,
            comma,
            hidden: false,
        };
    };

    const enter = (result: boolean | Draw): boolean => {
        if (typeof result === 'boolean') return result;
        onStack.add(result.node);
        stack.push(result);
        return false;
    };

    enter(visit(value, [], 0, undefined, true, true));
    while (stack.length > 0) {
        const top = stack[stack.length - 1]!;
        if (top.index < top.children.length) {
            const index = top.index++;
            const [childKey, child] = top.children[index]!;
            const hidden = enter(
                visit(
                    child,
                    [...top.path, childKey],
                    top.depth + 1,
                    typeof childKey === 'string' ? childKey : undefined,
                    index === top.children.length - 1,
                    top.isArray,
                ),
            );
            top.hidden = top.hidden || hidden;
            continue;
        }
        stack.pop();
        onStack.delete(top.node);
        lines.push({
            path: top.path,
            depth: top.depth,
            tokens: [{ kind: 'punct', text: top.close }, ...top.comma],
            copyValue: false,
            copyPath: false,
            closing: true,
        });
        if (!top.hidden) {
            top.line.copyValue = true;
            top.line.value = top.node;
        }
        const parent = stack[stack.length - 1];
        if (parent) parent.hidden = parent.hidden || top.hidden;
    }
    return lines;
}

// A key written bare: no `.`, `[`, `]`, `"` or whitespace, not empty, not all digits, not `*`.
const BARE = /^[^.[\]"\s]+$/;

/**
 * A path as text: segments joined with `.`, an index as its digits (`parts.0`), and a key that
 * holds `.`, `[`, `]`, `"` or whitespace, or is empty, all digits or `*`, as `["…"]` in JSON
 * string escaping (`labour["rate.eur"]`). The root is the empty string.
 */
export function formatJsonPath(path: readonly (string | number)[]): string {
    let out = '';
    for (const segment of path) {
        if (typeof segment === 'number') out += (out === '' ? '' : '.') + String(segment);
        else if (BARE.test(segment) && !/^\d+$/.test(segment) && segment !== '*')
            out += (out === '' ? '' : '.') + segment;
        else out += `[${JSON.stringify(segment)}]`;
    }
    return out;
}

/**
 * Reads `formatJsonPath`'s form back: a bare all-digit segment is an index, `*` as a whole bare
 * segment matches any one key or index, a bracketed JSON string is a key, and a bracket holding
 * digits (`list[0]`) or `*` is the bare segment. Throws a `SyntaxError` on any other bracket, on
 * one that is not closed, and on a bare segment `formatJsonPath` never writes (one holding
 * whitespace, a quote or a stray `]`, or text straight after a bracket), so a typo never becomes a
 * mask that silently matches nothing; in `maskedPaths` that fails the render, which hides
 * everything. Note that `["*"]` reads as the wildcard too: a mask names a key called `*` only by
 * matching every key there, which errs towards hiding.
 */
export function parseJsonPath(text: string): (string | number | '*')[] {
    const out: (string | number | '*')[] = [];
    // A bracket is followed by a dot, another bracket or the end, as `formatJsonPath` writes it.
    const afterBracket = (at: number) => {
        if (at < text.length && text[at] !== '.' && text[at] !== '[')
            throw new SyntaxError(`Not a path segment: ${text.slice(at)}`);
    };
    let i = 0;
    while (i < text.length) {
        if (text[i] === '.') {
            i++;
            continue;
        }
        if (text[i] === '[' && text[i + 1] !== '"') {
            const end = text.indexOf(']', i);
            const inner = end === -1 ? '' : text.slice(i + 1, end);
            if (/^\d+$/.test(inner)) out.push(Number(inner));
            else if (inner === '*') out.push('*');
            else throw new SyntaxError(`Not a path segment: ${text.slice(i)}`);
            i = end + 1;
            afterBracket(i);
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
            afterBracket(i);
            continue;
        }
        let j = i;
        while (j < text.length && text[j] !== '.' && text[j] !== '[') j++;
        const segment = text.slice(i, j);
        if (!BARE.test(segment)) throw new SyntaxError(`Not a path segment: ${text.slice(i)}`);
        out.push(/^\d+$/.test(segment) ? Number(segment) : segment);
        i = j;
    }
    return out;
}

/**
 * Whether `path` is the one `pattern` names, `*` standing for any one key or index. A segment
 * matches by its text, whether it or the path's segment is a number or a string, so `pins.1042`
 * names the key `"1042"` and `list["0"]` the index 0: a mask errs towards hiding.
 */
export function matchJsonPath(
    pattern: readonly (string | number | '*')[],
    path: readonly (string | number)[],
): boolean {
    return (
        pattern.length === path.length &&
        pattern.every((segment, i) => segment === '*' || String(segment) === String(path[i]))
    );
}

/**
 * The folds a viewer starts with: the paths given, in `formatJsonPath`'s form, or every non-empty
 * object and array at `initially` levels below the root or deeper (`0` folds the root, `1` every
 * node below it), down to 100 levels, past which nothing is drawn to fold. Nothing for
 * `undefined`. A fold takes no wildcard: `parts.*` folds nothing. A malformed path throws, as
 * `parseJsonPath` does.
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
    const onStack = new Set<unknown>();
    const stack: (Walk & { path: JsonPath })[] = [];
    const enter = (node: unknown, path: JsonPath) => {
        const shape = shapeOf(node, true);
        if (shape.kind !== 'object' && shape.kind !== 'array') return;
        if (onStack.has(node)) return;
        const children = childrenOf(shape);
        if (children.length === 0) return;
        if (path.length >= initially) out.add(formatJsonPath(path));
        if (path.length >= JSON_DRAWN_DEPTH) return;
        onStack.add(node);
        stack.push({ node, children, index: 0, path });
    };
    enter(value, []);
    while (stack.length > 0) {
        const top = stack[stack.length - 1]!;
        if (top.index >= top.children.length) {
            stack.pop();
            onStack.delete(top.node);
            continue;
        }
        const [key, child] = top.children[top.index++]!;
        enter(child, [...top.path, key]);
    }
    return out;
}

/** What `jsonText` reads besides the value: where it sits and what may not be written. */
export interface JsonTextOptions {
    /** The value's path in the document, for `isMasked`; the root (`[]`) by default. */
    path?: JsonPath;
    /** Whether the value at a path may not be written; asked again at the moment of the copy. */
    isMasked?: (path: JsonPath, value: unknown) => boolean;
    /** What a masked value is written as, a JSON string; "hidden" by default. */
    maskedText?: string;
    /** What a cycle is written as, a JSON string; "circular reference" by default. */
    circularText?: string;
}

/**
 * What "Copy value" writes: a string's raw text, anything else as JSON indented by two spaces, drawn
 * as the viewer draws it (a `bigint` as its digits, `NaN` as `null`). The mask is applied as the
 * text is made, from the value as it is then: a masked value (the value itself, raw, when it is
 * the one asked for) is written as `maskedText`, so a value changed in place since the last render
 * still never reaches the clipboard; a cycle is written as `circularText`. Iterative, and past
 * 100 levels a subtree is written on one line, so a deep nesting is not a text of
 * quadratic size. A hole in a sparse array is left out, as the viewer leaves it out.
 */
export function jsonText(value: unknown, options: JsonTextOptions = {}): string {
    const isMasked = options.isMasked ?? (() => false);
    const maskedText = options.maskedText ?? 'hidden';
    const circularText = options.circularText ?? 'circular reference';
    const path: JsonPath = [...(options.path ?? [])];
    if (isMasked([...path], value)) return maskedText;
    if (typeof value === 'string') return value;

    const out: string[] = [];
    const onStack = new Set<unknown>();
    interface Frame extends Walk {
        indent: string;
        isArray: boolean;
        close: string;
        flat: boolean;
        keyed: boolean;
    }
    const stack: Frame[] = [];
    // Writes a node's text, or its opening bracket and a frame for its children.
    const write = (node: unknown, inArray: boolean, indent: string, keyed: boolean): void => {
        const shape = shapeOf(node, inArray);
        if (shape.kind === 'leaf') return void out.push(shape.leaf.text);
        if (shape.kind === 'skip') return void out.push('null');
        if (onStack.has(node)) return void out.push(JSON.stringify(circularText));
        const children = childrenOf(shape);
        const [open, close] = shape.kind === 'array' ? ['[', ']'] : ['{', '}'];
        if (children.length === 0) return void out.push(open + close);
        out.push(open);
        onStack.add(node);
        stack.push({
            node,
            children,
            index: 0,
            indent,
            isArray: shape.kind === 'array',
            close,
            flat: stack.length >= JSON_DRAWN_DEPTH,
            keyed,
        });
    };
    write(value, true, '', false);
    while (stack.length > 0) {
        const top = stack[stack.length - 1]!;
        if (top.index < top.children.length) {
            const [key, child] = top.children[top.index]!;
            const inner = top.indent + '  ';
            out.push(
                (top.index > 0 ? ',' : '') +
                    (top.flat ? '' : `\n${inner}`) +
                    (typeof key === 'string'
                        ? `${JSON.stringify(key)}:${top.flat ? '' : ' '}`
                        : ''),
            );
            top.index++;
            path.push(key);
            if (isMasked([...path], child)) {
                out.push(JSON.stringify(maskedText));
                path.pop();
                continue;
            }
            const before = stack.length;
            write(child, top.isArray, inner, true);
            if (stack.length === before) path.pop();
            continue;
        }
        stack.pop();
        onStack.delete(top.node);
        out.push(top.flat ? top.close : `\n${top.indent}${top.close}`);
        if (top.keyed) path.pop();
    }
    return out.join('');
}
