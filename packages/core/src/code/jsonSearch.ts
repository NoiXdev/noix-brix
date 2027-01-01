/**
 * A search over a parsed JSON value, as the JSON viewer draws it. Framework-free, for the JSON
 * viewer's toolbar in both component packages.
 */
import type { JsonPath } from './jsonLines';
import { JSON_DRAWN_DEPTH, childrenOf, countLimit, shapeOf } from './jsonShape';
import { logSearch } from './logView';

/** The most hits `jsonSearch` returns by default; a list this long may have been cut there. */
export const JSON_SEARCH_LIMIT = 1000;

/** One place a search hit: a key's or a value's token, and the run inside its drawn text. */
export interface JsonSearchHit {
    /** The path of the line the token is on. */
    path: JsonPath;
    /** The key's token (`"name"`) or the primitive value's (`"Mara Linden"`, `1042`, `false`). */
    part: 'key' | 'value';
    /** Where the hit starts in the token's text as drawn, quotes included. */
    start: number;
    /** Where it ends, exclusive. */
    end: number;
}

export interface JsonSearchOptions {
    /** Whether the value at a path is never drawn: its key is searched, its value never. */
    isMasked?: (path: JsonPath, value: unknown) => boolean;
    /**
     * The most hits returned, the first ones; `JSON_SEARCH_LIMIT` by default, and when it is not a
     * number. Under 0 it is 0; a fraction is cut to its whole part.
     */
    limit?: number;
}

/** A frame of the walk: a container's children and how far the walk has come. */
interface Frame {
    node: unknown;
    path: JsonPath;
    children: [string | number, unknown][];
    index: number;
    isArray: boolean;
}

/**
 * Every place `query` occurs in the keys and primitive values of `value`, case-insensitively and as
 * plain text (the log viewer's fold, so the same on every machine), in the order the viewer draws
 * them: a key before its value, a node before its children. Text is read as the viewer draws it:
 * a key or a string inside its quotes and with its JSON escapes (a quote is `\"`), a number,
 * `true`, `false` and `null` as written; the quotes themselves never hit. A masked value is not
 * searched and nothing below it is, though its key is; a cycle and a container 100 levels down,
 * which the viewer draws as one line of words, are not searched either. Folds play no part: a hit
 * inside a folded node is found, and the viewer unfolds its path when it becomes the current one.
 * An empty query hits nothing; hits in one token do not overlap; at most `limit` hits are
 * returned. Iterative, so a deep nesting costs no call per level.
 */
export function jsonSearch(
    value: unknown,
    query: string,
    options: JsonSearchOptions = {},
): JsonSearchHit[] {
    const hits: JsonSearchHit[] = [];
    if (query === '') return hits;
    const limit = countLimit(options.limit, JSON_SEARCH_LIMIT);
    const isMasked = options.isMasked ?? (() => false);
    const onStack = new Set<unknown>();
    const stack: Frame[] = [];

    // The hits in one token's text, inside its quotes when it has them.
    const scan = (path: JsonPath, part: 'key' | 'value', text: string, quoted: boolean) => {
        const inner = quoted ? text.slice(1, -1) : text;
        const offset = quoted ? 1 : 0;
        for (const hit of logSearch([inner], query, limit - hits.length)) {
            hits.push({ path, part, start: hit.start + offset, end: hit.end + offset });
        }
    };

    const visit = (node: unknown, path: JsonPath, key: string | undefined, inArray: boolean) => {
        if (key !== undefined) scan(path, 'key', JSON.stringify(key), true);
        if (hits.length >= limit || isMasked(path, node)) return;
        const shape = shapeOf(node, inArray);
        if (shape.kind === 'leaf') {
            scan(path, 'value', shape.leaf.text, shape.leaf.kind === 'string');
            return;
        }
        if (shape.kind === 'skip') {
            scan(path, 'value', 'null', false);
            return;
        }
        if (onStack.has(node) || path.length >= JSON_DRAWN_DEPTH) return;
        onStack.add(node);
        stack.push({
            node,
            path,
            children: childrenOf(shape),
            index: 0,
            isArray: shape.kind === 'array',
        });
    };

    visit(value, [], undefined, true);
    while (stack.length > 0 && hits.length < limit) {
        const top = stack[stack.length - 1]!;
        if (top.index >= top.children.length) {
            stack.pop();
            onStack.delete(top.node);
            continue;
        }
        const [key, child] = top.children[top.index++]!;
        visit(child, [...top.path, key], typeof key === 'string' ? key : undefined, top.isArray);
    }
    return hits.slice(0, limit);
}

/** A JSON viewer's current search hit, as it reports it (Vue `hit-change`, React `onHitChange`). */
export interface JsonViewerHit {
    /** Its place among the hits, from 0. */
    index: number;
    /** How many hits there are, at most `JSON_SEARCH_LIMIT`. */
    total: number;
    /** Its path in `value`, or in the filter's output where the hit is in a value it made. */
    path: JsonPath;
    /** Whether it is in a key or in a primitive value. */
    part: 'key' | 'value';
}
