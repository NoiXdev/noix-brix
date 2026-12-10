import type { ComponentType } from 'react';

/** An icon the caller gives: a component that takes a class (decision 0013). */
type ResultIcon = ComponentType<{ className?: string }>;

/**
 * What a row draws before its text: an icon tile (the caller's icon component on a 28px `--muted`
 * tile) or the shipped record avatar at 28px. Both are decoration and hidden from assistive
 * technology: the row's text names the thing.
 */
export type ResultLeading =
    { kind: 'icon'; icon: ResultIcon } | { kind: 'avatar'; initials: string; src?: string };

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
    /** A visual before the text, hidden from assistive technology. */
    leading?: ResultLeading;
    /**
     * A short word at the row's end ("Customer"). It is part of the option's text, read after the
     * secondary line, and is neither matched nor highlighted.
     */
    trailing?: string;
}

/**
 * A headed group of rows. A section with no rows draws no heading and is skipped by the
 * selection.
 */
export interface ResultSection {
    key: string;
    heading: string;
    rows: ResultRow[];
    /** A 13px glyph before the heading, hidden from assistive technology. */
    icon?: ResultIcon;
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
