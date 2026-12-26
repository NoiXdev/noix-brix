// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RowMenuAction } from './rowActions';

export interface RowActionsProps {
    /**
     * The row's actions, in order: each a label and a handler, a label and an `href` (a
     * `RowLinkAction`), or a label and `children` (a `RowSubmenuAction`, a row that opens a
     * submenu of commands, which reaches every host of the row menu), optionally with a
     * hint, danger ink or disabled. They fill both the kebab menu and the right-click menu.
     * A submenu opens with Enter, Space or the arrow into it in the reading direction, the
     * other arrow closes it back onto its row, and Escape closes the whole menu.
     */
    actions: RowMenuAction[];
    /** The kebab's `data-testid`. */
    kebabTestid?: string;
    /** Accessible name of the kebab, which has no text of its own. Defaults to the contract's `moreActions`. */
    menuLabel?: string;
    /** Shows the kebab's name in a tooltip on hover and on keyboard focus, as its name. */
    kebabTooltip?: boolean;
}
