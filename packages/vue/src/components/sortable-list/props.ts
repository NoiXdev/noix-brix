// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SortableItem, SortableMove, SortableMoveAnswer } from './sortableItem';

export interface SortableListProps<T extends SortableItem> {
    /** The items in their current order. The caller owns it and takes the new one from `reorder`. */
    items: readonly T[];
    /** Names the list for a screen reader. */
    label: string;
    /** The ground the list sits on: rows are divided by a rule on a `card`, not in a `popover`. */
    surface?: 'card' | 'popover';
    /** Draws a move-up and a move-down button at the end of every free row. */
    moveButtons?: boolean;
    /** Joins the nearest `SortableGroup`; without one, nothing changes. */
    listId?: string;
    /** What an empty list in a group says; the label contract's line when not given. */
    emptyText?: string;
    class?: string;
}

export interface SortableGroupProps<T extends SortableItem> {
    /** Names the group, a `group` around its lists; each list keeps its own name. */
    label: string;
    /** Asked on every drop that changes a place; a string refuses it with that reason. */
    onMove?: (move: SortableMove<T>) => SortableMoveAnswer;
    /** Whether an item may land in a list; asked before a carry offers that list. */
    accepts?: (item: T, to: string) => boolean;
    class?: string;
}
