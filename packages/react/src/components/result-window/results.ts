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
