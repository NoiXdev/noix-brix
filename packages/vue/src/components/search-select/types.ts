import type { Component } from 'vue';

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
     * The text a screen reader is given for `hint`, in its place in the row's description, while
     * the row still shows `hint` (a time zone's "UTC+01:00" is heard as "currently UTC+01:00").
     * The hint itself when not given.
     */
    hintLabel?: string;
    /**
     * A colour dot before the label, in the row and in the closed trigger: any CSS colour, drawn
     * as given. It is decoration (`aria-hidden`), so a colour that means something must also be
     * said in the label or the description. The `option-mark` slot wins over it.
     */
    colour?: string;
    /**
     * The heading of the group the option belongs to. Rows are drawn grouped, groups in the order
     * of their first option; options without one (or with an empty one) form an unheaded run at
     * the place of the first of them.
     */
    group?: string;
    /**
     * The option's level in a tree, `0` at the root: the row is indented one step of `1rem` per
     * level, up to four steps: a deeper row keeps the fourth step and starts with a muted, hidden
     * "… / ". Floored, and a negative level is `0`.
     */
    depth?: number;
    /**
     * The option's place in the tree ("Workshop / Bench 2 / Drawer A"). It is the row's
     * accessible name, so it should end with the label; while a term is typed the row shows it in
     * place of the label, unindented, its ancestors in the description's ink and its last segment in
     * the row's. Matched by the search.
     */
    path?: string;
}

/**
 * A row at the end of a `SearchSelect`'s list that does something rather than choosing a value:
 * "New customer…", an import. It is drawn after the options and after the quick-create row,
 * below a rule, whatever is typed: the search never filters it, and choosing it never changes
 * the value. Choosing it (a press, or Enter while it is highlighted) closes the list with the
 * focus back on the trigger, then calls `onSelect`.
 */
export interface SearchSelectAction {
    /** Names the row for the caller (`data-action-id`); unique among the actions. */
    id: string;
    /** The row's words, and its accessible name. */
    label: string;
    /**
     * A glyph drawn before the label at 16px, `aria-hidden`, in the label's ink: the label names
     * the row, the glyph only helps the eye.
     */
    icon?: Component;
    /**
     * Called once when the row is chosen, after the list has closed, with the term that was
     * typed, trimmed (`''` when nothing was).
     */
    onSelect: (term: string) => void;
}
