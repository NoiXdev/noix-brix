// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SearchSelectAction, SearchSelectOption } from './types';
import type { HTMLAttributes } from 'vue';

export interface SearchSelectProps {
    /** The chosen option's value, or `null` for none. */
    modelValue: string | number | null;
    /**
     * The options to choose from, each a `value` and a `label`, optionally disabled, described,
     * hinted, grouped and placed in a tree.
     */
    options: readonly SearchSelectOption[];
    /** The trigger's id, so a `<label for>` can name it. */
    id?: string;
    /** The trigger's text while nothing is chosen; the contract's `selectPlaceholder` when not given. */
    placeholder?: string;
    /**
     * The trigger's text while `modelValue` is a value no option holds, so a stored value
     * the list no longer offers is shown rather than read as empty. An option that holds the
     * value wins. Without it such a value shows the placeholder.
     */
    selectedLabel?: string;
    /**
     * With `serverFilter`, opening the list emits `search` with `''` at once, not debounced,
     * so a remote list loads its first page. Without `serverFilter` it does nothing.
     */
    searchOnOpen?: boolean;
    /** Overrides the label contract's `search` for this control's search field. */
    searchPlaceholder?: string;
    /** Overrides the label contract's `noMatches` for this control's empty list. */
    emptyText?: string;
    /**
     * With a kept value no option holds, draws it as unavailable: the value in italic and a
     * neutral tag before the clear button. A value an option holds is drawn as usual. Give it
     * with `selectedLabel`: the raw value is never drawn, so without a label the trigger reads
     * the placeholder in italic with the tag.
     */
    selectedUnavailable?: boolean;
    /** The unavailable tag's words; the label contract's `selectUnavailable` when not given. */
    unavailableLabel?: string;
    /** Draws the chosen option's hint after its label in the closed trigger. */
    hintInTrigger?: boolean;
    /**
     * `sm` draws the trigger 28px tall, the height of `Button size="sm"`, for a filter bar of
     * fields, pickers and buttons in one row: the corner capped at 10px, the glyphs 14px and
     * the clear button moved in with them. The text, the edge, the focus ring, the invalid
     * edge and the fade are the default's, and the open list is the same list. A size other
     * than `default` is drawn as `data-size` on the trigger.
     */
    size?: 'sm' | 'default';
    /** Greys the trigger out; the list does not open. */
    disabled?: boolean;
    /** Draws a clear button beside the trigger while a value is chosen; on by default. */
    clearable?: boolean;
    /**
     * Draws a first row that chooses `null`: its words, or with `true` the label contract's
     * `selectNone`. Not drawn while a term is typed. Without it the list is drawn as before.
     */
    noneOption?: boolean | string;
    /** Shows a loading line in place of the list while the caller fetches options. */
    loading?: boolean;
    /**
     * Offers a quick-create row at the end of the options for a typed term, unless
     * `hideCreateOnExactMatch` hides it for an exact match. Choosing it emits `create`
     * with the trimmed term.
     */
    creatable?: boolean;
    /**
     * With `creatable`, also offers the quick-create row while nothing is typed ("Create
     * new"); choosing it emits `create` with `''`. Off by default.
     */
    createOnEmpty?: boolean;
    /**
     * With `creatable`, hides the quick-create row while the term equals an option's label
     * (trimmed, and folded as the search folds: case, accents and `ß`, so `muller` equals
     * `Müller`); on by default. Off, the row stays, for a list where two entries may share
     * a name.
     */
    hideCreateOnExactMatch?: boolean;
    /**
     * With `creatable`, the quick-create row's words for the trimmed term, `''` for the
     * row `createOnEmpty` draws while nothing is typed. The label contract's
     * `createOption` and `createOptionEmpty` when not given.
     */
    createLabel?: (term: string) => string;
    /**
     * Rows at the end of the list that do something rather than choose a value, each an `id`,
     * a `label`, an optional `icon` and an `onSelect`. Drawn after the options and the
     * quick-create row, below a rule, whatever is typed. Without it, or with an empty array,
     * the list is drawn as before.
     */
    actions?: readonly SearchSelectAction[];
    // When true the component stops filtering locally and defers to the parent,
    // which reacts to `search` and feeds back a pre-filtered `options` list.
    serverFilter?: boolean;
    /**
     * How many milliseconds of no typing a search waits for under `serverFilter`, 250 when not
     * given, as in `SearchField`: raise it where a short term is a slow question. `0` searches in
     * the next task. A changed value holds from the next key on. Without `serverFilter` it does
     * nothing, and `searchOnOpen`'s first search never waits.
     */
    debounce?: number;
    /**
     * Says that more options match than are listed: the caller's words, on one line under the
     * scrolling options and above any `actions`, in view without scrolling. Give it while it is
     * true, usually beside a first page under `serverFilter`. Not drawn while `loading` or when no
     * option is listed; it is no option, and the keys pass it by. Said once per answer after the
     * number of options listed. Without it the list is drawn as before.
     */
    moreText?: string;
    class?: HTMLAttributes['class'];
}
