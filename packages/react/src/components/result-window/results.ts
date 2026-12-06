/**
 * One row of the result window. `opens` is what the row leads to, and what a selection is
 * remembered by.
 */
export interface ResultRow {
    id: string;
    label: string;
    /** A second line, matched and highlighted like the label. */
    secondary?: string;
    /** What choosing the row opens: a route, a record key, a command name. The consumer's own. */
    opens: string;
}

/**
 * A headed group of rows. A section with no rows draws no heading and is skipped by the
 * selection.
 */
export interface ResultSection {
    key: string;
    heading: string;
    rows: ResultRow[];
}

/** A run of text, and whether the query matched it. */
export interface MatchSegment {
    text: string;
    match: boolean;
}

/**
 * Splits `text` into the runs the query matches and the runs it does not, longest term first.
 *
 * The query is split on whitespace into terms; the terms are tried longest first so that `ab abc`
 * against `abcd` marks `abc`, not `ab`. Matching is case-insensitive and the terms are escaped, so
 * a query of `(` is the character it is. The result is plain text segments: nothing here builds
 * markup, so a query that contains markup is drawn as the characters the user typed.
 */
export function splitMatches(text: string, query: string): MatchSegment[] {
    const seen = new Set<string>();
    const terms = query
        .split(/\s+/)
        .filter((term) => term !== '')
        .filter((term) => {
            const folded = term.toLowerCase();
            if (seen.has(folded)) {
                return false;
            }
            seen.add(folded);
            return true;
        })
        .sort((a, b) => b.length - a.length);

    if (terms.length === 0 || text === '') {
        return [{ text, match: false }];
    }

    const pattern = new RegExp(
        terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'),
        'gi',
    );
    const segments: MatchSegment[] = [];
    let cursor = 0;
    for (const found of text.matchAll(pattern)) {
        const start = found.index;
        if (start > cursor) {
            segments.push({ text: text.slice(cursor, start), match: false });
        }
        segments.push({ text: found[0], match: true });
        cursor = start + found[0].length;
    }
    if (cursor < text.length) {
        segments.push({ text: text.slice(cursor), match: false });
    }
    return segments.length > 0 ? segments : [{ text, match: false }];
}
