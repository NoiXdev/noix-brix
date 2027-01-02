/**
 * A folder tree for the navigation column: rows that open and shut, with counts, a shut folder's
 * sum, a row menu and rows that take a drop, one tree per account under a section heading that
 * can be shut.
 */
export { default as TreeNav } from './TreeNav.vue';
export type { TreeNavProps } from './props';
export { default as TreeNavSection } from './TreeNavSection.vue';
export type { TreeNavSectionProps } from './props';
export type {
    TreeNavHandle,
    TreeNavMoveAnswer,
    TreeNavMoveRequest,
    TreeNavRow,
    TreeNavRowEndProps,
} from './types';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
