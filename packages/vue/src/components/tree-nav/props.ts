// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RowMenuAction } from '../row-actions/rowActions';
import type { TreeNavMoveAnswer, TreeNavMoveRequest, TreeNavRow } from './types';
import type { HTMLAttributes } from 'vue';

export interface TreeNavProps {
    /** The rows, flat: a row names its parent by `parentKey`; siblings keep this order. */
    rows: TreeNavRow[];
    /** The key of the current page's row. Not read in `mode="select"`, where `selected` is. */
    current?: string;
    /**
     * What a row is: a page of the application (`navigation`, the default) or a record to pick
     * (`select`), whose rows are `aria-selected`, select on a press and on Enter, and draw no link.
     */
    mode?: 'navigation' | 'select';
    /** Whether a shut folder draws the sum of every count below it. */
    sumShut?: boolean;
    /** A row's menu. A row whose list is empty draws no kebab and opens no menu. */
    actions?: (row: TreeNavRow) => RowMenuAction[];
    /** Whether a row takes what is dragged over it. Without it no row is a drop target. */
    canDrop?: (row: TreeNavRow, event: DragEvent) => boolean;
    /** Whether rows can be moved, by drag and by the menu's "Move": all, or by a predicate. */
    movable?: boolean | ((row: TreeNavRow) => boolean);
    /**
     * A row was moved (written `@move`): its key, its new parent (`null` for the top), its
     * index there, the row and where it was. `false` puts it back; a string puts it back
     * and is said as the reason; a promise is waited for.
     */
    onMove?: (move: TreeNavMoveRequest) => TreeNavMoveAnswer;
    /** Above it a count reads `cap+`. Unset, the column's `countCap`, else 99. */
    countCap?: number;
    class?: HTMLAttributes['class'];
}

export interface TreeNavSectionProps {
    /** The heading, and the tree's name. */
    title: string;
    /** Whether the heading shuts and opens the tree. */
    collapsible?: boolean;
    class?: HTMLAttributes['class'];
}
