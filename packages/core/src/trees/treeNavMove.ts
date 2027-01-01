/**
 * Moving a tree navigation's own rows (`movable`, the approved page's second slice), under the
 * names the tree navigation shipped with. Every function and type here is core's neutral tree move
 * (`treeMove.ts`) under its `treeNav` name, the same function and the same shape, so the tree
 * navigation and its callers read as they did and a sortable tree moves the same way (stage 20,
 * S1-2).
 */
export {
    moveTreeRow as moveTreeNavRow,
    treeCarryHome as treeNavCarryHome,
    treeCarryKey as treeNavCarryKey,
    treeCarryResolve as treeNavCarryResolve,
    treeCarryWords as treeNavCarryWords,
    treePointerPlace as treeNavPointerPlace,
    treeSubtree as treeNavSubtree,
} from './treeMove';
export type {
    TreeCarryPlace as TreeNavCarryPlace,
    TreeCarryStep as TreeNavCarryStep,
    TreeCarryWords as TreeNavCarryWords,
    TreeMoveEvent as TreeNavMoveEvent,
    TreePointerTarget as TreeNavPointerTarget,
} from './treeMove';
