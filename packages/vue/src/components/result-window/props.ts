// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ResultSection } from './results';
import type { HTMLAttributes } from 'vue';

export interface ResultWindowProps {
    /** Whether the window is open. */
    open: boolean;
    /** The sections to draw, in order. A section with no rows draws nothing. */
    sections: ResultSection[];
    /** The text in the field. */
    query: string;
    /** While true, Enter is held: it must not open a row from the previous answer. */
    pending?: boolean;
    /**
     * The last answer failed: the window shows its failure state, and a held Enter opens
     * nothing.
     */
    failed?: boolean;
    /**
     * The shortest query the caller searches for. Under it, and with an empty query and no
     * rows, the window shows a hint in place of rows or "No results" (over an empty query,
     * `pending` and `failed` come first). No default: without it nothing changes.
     */
    minQuery?: number;
    /** Milliseconds from the last typed change to `search`. */
    debounce?: number;
}

export interface ResultWindowTriggerProps {
    /** The button's text and its accessible name ("Search"). */
    label: string;
    /** The shortcut to show, one cap per key (`['⌘', 'K']`). None by default. */
    keys?: string[];
    class?: HTMLAttributes['class'];
}
