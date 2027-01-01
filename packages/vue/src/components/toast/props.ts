// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PortalTarget } from '@noix-dev/brix-core';

export interface ToastHostProps {
    /**
     * How long a host-timed success stays, in milliseconds: one that names no duration of its
     * own and carries no link. `null` switches that default off; `undefined` takes
     * `TOAST_SUCCESS_MS`. A toast that names its own duration keeps it either way.
     */
    duration?: number | null;
    /**
     * Where the bar is drawn: along the lower edge (the default), on a row of its own, or not.
     */
    progress?: 'edge' | 'inline' | 'none';
    /** Holds every clock while the window has lost focus or the document is hidden. */
    pauseOnWindowBlur?: boolean;
    /**
     * The key that takes the focus to the newest toast's button from anywhere on the page, and back:
     * a `KeyboardEvent.key`, pressed without modifiers. `F8` unless another is named, a function key
     * as a rule, because a letter would be taken from a text field too; `null` for none. It is taken
     * only while a toast with an `action` is up.
     */
    actionKey?: string | null;
    /**
     * Where the stack is drawn: a selector, an element, or `null` for in place, where the
     * host is declared. Unset, the provided target (`createPortalTarget`,
     * `providePortalTarget`), else `document.body`. Give a selector under server rendering,
     * where no element exists yet; a target is looked up once the application has mounted, so
     * it may come later in the same tree. Inside a target the stacking layers rank the overlays
     * against one another, and against the rest of the page only if the target is not inside
     * a lower stacking context; in place, an ancestor with `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
}
