// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type {
    SortableTreeAction,
    SortableTreeMoveAnswer,
    SortableTreeMoveRequest,
    SortableTreeNode,
} from './types';
import type { HTMLAttributes } from 'vue';

export interface SortableTreeProps {
    /** The rows, flat: a row names its parent by `parentKey`; siblings keep this order. */
    rows: SortableTreeNode[];
    /** The tree's name, as a screen reader hears it. */
    label?: string;
    /** A row's actions: buttons at its end and rows of its menu. */
    actions?: (row: SortableTreeNode) => SortableTreeAction[];
    /**
     * Whether rows can be moved, by the handle, Space and the menu's "Move": all, or by a
     * predicate. Nothing is movable without `onMove`.
     */
    movable?: boolean | ((row: SortableTreeNode) => boolean);
    /**
     * A row was moved (written `@move`): its key, its new parent (`null` for the top), its
     * index there, the row and where it was. `false` puts it back; a string puts it back
     * and is said and drawn as the reason; a promise is waited for.
     */
    onMove?: (move: SortableTreeMoveRequest) => SortableTreeMoveAnswer;
    /** The ground the tree sits on, which the dragged row's copy takes. */
    surface?: 'page' | 'card' | 'popover';
    /** The deepest level that is still indented further; below it rows keep that indent. */
    indentLimit?: number;
    class?: HTMLAttributes['class'];
}
