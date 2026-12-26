/**
 * A tree on a page or in a card whose rows a person reorders and moves under any other row, by a
 * handle or by keyboard, with one selected row and buttons of their own.
 */
export { default as SortableTree } from './SortableTree.vue';
export type { SortableTreeProps } from './props';
export type {
    SortableTreeAction,
    SortableTreeMoveAnswer,
    SortableTreeMoveRequest,
    SortableTreeNode,
    SortableTreeRowEndProps,
} from './types';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
