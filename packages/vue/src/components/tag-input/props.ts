// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SearchSelectOption } from '../search-select';
import type { HTMLAttributes } from 'vue';

export interface TagInputProps {
    /** The tags, in the order they were added. */
    modelValue: string[];
    /** The input's id, so a `<label for>` can name it. */
    id?: string;
    /**
     * The characters, besides Enter, that commit the text as they are typed; a paste is split on
     * them and on newlines.
     */
    separators?: string[];
    /** Refuses a tag with the message it returns; `undefined` lets it through. */
    validate?: (tag: string) => string | undefined;
    /** Rewrites a trimmed tag before it is validated and added. */
    normalise?: (tag: string) => string;
    /** Compares tags exactly when looking for a duplicate, instead of ignoring case. */
    caseSensitive?: boolean;
    /** Commits the text when the input loses focus. */
    commitOnBlur?: boolean;
    /**
     * Commits the text, or chooses the highlighted suggestion, on a plain Tab, as Enter does.
     * The Tab is cancelled only when a tag was added; otherwise focus moves on.
     */
    commitOnTab?: boolean;
    /** The most tags the field holds. At the limit the input is read only. */
    max?: number;
    /** Draws a tag with the chip's lock and no remove button. */
    isLocked?: (tag: string) => boolean;
    /** Why a locked tag is locked, read after it. */
    lockedReason?: (tag: string) => string | undefined;
    /** Tags to offer while typing, in `SearchSelect`'s option model; a choice adds its value. */
    suggestions?: readonly SearchSelectOption[];
    /** Stops filtering the suggestions locally: typing emits a debounced `search`. */
    serverFilter?: boolean;
    /** Shows a loading line in the suggestion panel while the caller fetches. */
    loading?: boolean;
    /** What the chips are called in the chip list's name; the label contract's "Tags". */
    listLabel?: string;
    /** Fades the field and takes every part of it out of use. */
    disabled?: boolean;
    /** Draws the chips without remove buttons; the input takes focus and commits nothing. */
    readonly?: boolean;
    /** The input's placeholder. At `max` it counts the tags instead. */
    placeholder?: string;
    class?: HTMLAttributes['class'];
    /**
     * Called with every change the field itself accepts, before it is reported: `next` is the
     * whole list, `change` the tags added and removed. Returning nothing, the change is
     * reported at once, as without it. Returning a promise, the field is busy until it
     * settles: resolved with nothing, the change is reported; rejected, or resolved with a
     * string, it is refused. One that throws refuses at once.
     */
    commit?: (
        next: string[],
        change: { added: string[]; removed: string[] },
    ) => void | Promise<void | string>;
}
