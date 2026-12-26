// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RowMenuAction } from '../row-actions/rowActions';

export interface ContextMenuProps {
    /**
     * The menu's actions, in order: commands, links and submenus of commands, as on row
     * actions. A submenu's rows report through `select` as a top-level command does.
     */
    actions: RowMenuAction[];
    /** The menu's accessible name. Defaults to the contract's `tableActions`. */
    label?: string;
    /**
     * The actions are reachable elsewhere too, so a target that cannot take focus is not a dead
     * end for a keyboard or for iOS. Silences the development warning, and changes nothing else.
     */
    actionsElsewhere?: boolean;
}
