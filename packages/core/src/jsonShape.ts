/**
 * What `JSON.stringify` would make of a value, as the JSON viewer's walks read it. Private to core:
 * `jsonLines`, `jsonSearch` and `evaluateJsonFilter` share it, and the barrel exports none of it.
 */

/**
 * The deepest level a viewer draws, 100: a non-empty object or array at this depth below the root
 * is one line, its brackets and `deepText`, with no fold. Its subtree is still walked for the mask
 * check, and Copy value writes it (`jsonText`, on one line past this depth).
 */
export const JSON_DRAWN_DEPTH = 100;

export type Leaf = { kind: 'string' | 'number'; text: string };
export type Shape =
    | { kind: 'leaf'; leaf: Leaf }
    | { kind: 'object'; entries: [string, unknown][] }
    | { kind: 'array'; items: unknown[] }
    | { kind: 'skip' };

/** What `JSON.stringify` would make of a value, as a shape to draw. `skip` is left out of an object. */
export function shapeOf(value: unknown, inArray: boolean): Shape {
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
export function childrenOf(shape: Shape): [string | number, unknown][] {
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

/**
 * A caller's `limit` as a count: absent or not a number, `fallback`; under 0, 0; otherwise its
 * whole part. So a negative limit never slices from the end and a `NaN` never lifts the bound.
 */
export function countLimit(limit: number | undefined, fallback: number): number {
    if (typeof limit !== 'number' || Number.isNaN(limit)) return fallback;
    return Math.max(0, Math.floor(limit));
}
