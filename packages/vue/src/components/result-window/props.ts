// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ResultSection } from './results';
import type { BreakpointName } from '@noix-dev/brix-core';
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
    /**
     * Whether Enter pressed before the answer is there (while a search waits for the debounce, or
     * while `pending`) is held and opens the answer's selected row. True by default; with false
     * such an Enter opens nothing, now or later.
     */
    holdEnter?: boolean;
}

export interface ResultWindowTriggerProps {
    /** The button's text and its accessible name ("Search"). */
    label: string;
    /** The shortcut to show, one cap per key (`['⌘', 'K']`). None by default. */
    keys?: string[];
    /**
     * Whether the trigger is the square with the glyph alone, at every width; the label stays its
     * name. `true` wins over `compactBelow`; `false` leaves the breakpoint in charge. Give it a
     * boolean from the start where it changes, so that the button is never drawn anew.
     */
    compact?: boolean;
    /**
     * The breakpoint of the window under which the trigger is the square, decided in CSS (`'lg'` is
     * narrower than 1024px). Unset, the full form at every width. Going from unset to a name, with
     * `compact` unset too, draws the button anew.
     */
    compactBelow?: BreakpointName;
    class?: HTMLAttributes['class'];
}
