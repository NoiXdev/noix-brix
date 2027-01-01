/**
 * Messages a server gave for a list of rows, keyed by flat nested paths (`parts.2.qty`,
 * `parts[2][qty]`), read into one entry per row. Framework-free, so both component packages give
 * their repeatable rows the same shape.
 */

/** A row's messages as `rowErrorsFromPaths` gives them: the shape `RepeatableRows`' `errors` takes. */
export interface PathRowErrors {
    row?: string;
    fields?: Record<string, string>;
}

const WHOLE_NUMBER = /^(?:0|[1-9]\d*)$/;

/** The segments after the path: `.a.b`, `[a][b]` and `[a].b` alike; `null` when malformed. */
function segmentsOf(rest: string): string[] | null {
    const segments: string[] = [];
    let at = 0;
    while (at < rest.length) {
        let segment: string;
        if (rest[at] === '.') {
            let end = at + 1;
            while (end < rest.length && rest[end] !== '.' && rest[end] !== '[') end += 1;
            segment = rest.slice(at + 1, end);
            at = end;
        } else if (rest[at] === '[') {
            const end = rest.indexOf(']', at + 1);
            if (end < 0) return null;
            segment = rest.slice(at + 1, end);
            at = end + 1;
        } else {
            return null;
        }
        if (segment === '') return null;
        segments.push(segment);
    }
    return segments;
}

/**
 * Reads the keys of `messages` that name a row of the list at `path` into one entry per row index,
 * which a caller hands to `RepeatableRows`' `errors`. It reads `path.N.field` (dot form) and
 * `path[N][field]` or `path[N].field` (bracket form); a deeper key keeps the rest as its field in
 * dot form (`parts[2][size][front]` gives `size.front`), and `path.N` or `path[N]` alone gives the
 * row's message. A list gives its first message; an empty list or string gives none. It ignores
 * a key of another path (or one that only starts with `path`), an `N` that is not a whole number
 * (`parts.x.qty`, `parts.-1.qty`, and `parts.1.5.qty`, whose field would start with a number), and
 * a malformed key. `path` is compared as text, never read as a pattern. The first message given
 * for a row or a field is kept, and a field named like a member every object inherits
 * (`constructor`, `toString`, `__proto__`) is kept as an own property like any other.
 */
export function rowErrorsFromPaths(
    messages: Readonly<Record<string, string | readonly string[]>>,
    path: string,
): Record<number, PathRowErrors> {
    const result: Record<number, PathRowErrors> = {};
    for (const [key, given] of Object.entries(messages)) {
        if (!key.startsWith(path)) continue;
        const segments = segmentsOf(key.slice(path.length));
        if (segments === null || segments.length === 0) continue;
        const [index, ...field] = segments;
        if (!WHOLE_NUMBER.test(index!)) continue;
        if (field.length > 0 && WHOLE_NUMBER.test(field[0]!)) continue;
        const message = typeof given === 'string' ? given : given[0];
        if (message === undefined || message === '') continue;
        const entry = (result[Number(index)] ??= {});
        if (field.length === 0) {
            entry.row ??= message;
        } else {
            const fields = (entry.fields ??= {});
            const name = field.join('.');
            // Own properties only: a field named `constructor` or `toString` must not read the
            // inherited member as a message already kept, and `__proto__` must not set the prototype.
            if (!Object.hasOwn(fields, name)) {
                Object.defineProperty(fields, name, {
                    value: message,
                    enumerable: true,
                    writable: true,
                    configurable: true,
                });
            }
        }
    }
    return result;
}
