// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { FilterCheckOption } from './filterCheckOption';

export interface FilterCheckMenuProps {
    /** The panel's heading and the trigger's text, e.g. 'Job status'. */
    label: string;
    /**
     * Text on the trigger when it should differ from the heading, e.g. a summary of the
     * selection such as 'Only: On the bench'. Omit for the trigger to show `label`.
     */
    triggerLabel?: string;
    /**
     * The entries to tick, in order: each a key, a label and the values it stands for,
     * optionally with a count and one level of children.
     */
    options: FilterCheckOption[];
    /** Selected values, flat. May hold values no entry stands for; they are kept as they are. */
    modelValue: string[];
    /** Entries from this index on live behind the reveal. Omit for no collapsing. */
    collapseAfter?: number;
    /** Divider caption above the collapsed tail, e.g. 'Finished jobs from here'. */
    collapseLabel?: string;
    /** Overrides the contract's `revealMore`; the hidden count is appended in brackets. */
    revealLabel?: string;
    /** Overrides the contract's `hideMore`. */
    hideLabel?: string;
    /** Overrides the contract's `variants`: the noun after a group's child count. */
    childrenLabel?: string;
    /**
     * A search field above the entries. Worth it from a few dozen entries on; below that
     * it is one more thing to look past, so it is opt-in rather than a length threshold.
     * It finds a label in any case and with or without accents (`muller` finds `Müller`).
     */
    searchable?: boolean;
    /** Overrides the contract's `search`. */
    searchPlaceholder?: string;
    /** Overrides the contract's `nothingFound`. */
    emptyLabel?: string;
    /** Overrides the contract's `reset`. */
    resetLabel?: string;
    /**
     * The locale the counts are grouped in. Left out, the provided language
     * (`createUiLanguage`), else `Intl.NumberFormat` takes the runtime's own locale —
     * deliberately, and not `'en-US'` or `'de-DE'`: a consumer who supplies a catalogue in
     * their language should not get American digit grouping beside it. A tag `Intl` refuses
     * (`en_US`) falls back to the runtime's own too. A caller who wants a fixed grouping
     * names it here.
     */
    locale?: string;
}
