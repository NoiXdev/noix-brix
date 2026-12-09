/**
 * One entry of a `MultiSelect`'s list.
 *
 * It lives in a plain module so the public type is resolved without the framework's plugin.
 */
export interface MultiSelectOption {
    /** The id kept in the value when this one is chosen. */
    value: string;
    label: string;
    /** Draws the row faded, its description at full strength, and it cannot be ticked. */
    disabled?: boolean;
    /** A second line under the label, matched by the search. It can say why a row is disabled. */
    description?: string;
    /** A short text at the row's end, matched by the search. */
    hint?: string;
    /** The heading of the option's group, as `SearchSelect`'s. */
    group?: string;
    /** A picture or initials drawn in the option's chip, at 18px. */
    avatar?: { src?: string | null; initials: string };
}
