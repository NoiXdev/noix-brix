/**
 * One entry of a `SearchSelect`'s list.
 *
 * It lives in a plain module rather than inside the SFC because the `exports` map is this
 * package's public API (invariant 9): a type resolved out of a `.vue` file needs the Vue
 * TypeScript plugin on the consumer's side, and every other family puts its public type in a
 * `.ts` of its own.
 */
export interface SearchSelectOption {
    /** The value emitted when this one is chosen. */
    value: string | number;
    label: string;
    disabled?: boolean;
    /**
     * A second line under the label, a sentence: muted at rest, and matched by the search. It
     * describes the row (`aria-describedby`) and is not part of its name, and screen readers
     * announce the description of the list's active row unevenly, so nothing only it says should
     * be needed to choose. No screen reader has been tried on it.
     */
    description?: string;
    /**
     * A short text at the row's end, a code such as a part number, and matched by the search. It
     * describes the row as `description` does, so two rows with the same label told apart only by
     * their hint may sound alike: give them labels that differ, or a `path`.
     */
    hint?: string;
    /**
     * The heading of the group the option belongs to. Rows are drawn grouped, groups in the order
     * of their first option; options without one (or with an empty one) form an unheaded run at
     * the place of the first of them.
     */
    group?: string;
    /**
     * The option's level in a tree, `0` at the root: the row is indented one step of `1rem` per
     * level. Floored, and a negative level is `0`.
     */
    depth?: number;
    /**
     * The option's place in the tree ("Workshop / Bench 2 / Drawer A"). It is the row's
     * accessible name, so it should end with the label; while a term is typed the row shows it in
     * place of the label, unindented. Matched by the search.
     */
    path?: string;
}
