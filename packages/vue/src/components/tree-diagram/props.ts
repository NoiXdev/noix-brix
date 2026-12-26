// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type {
    TreeDiagramAction,
    TreeDiagramMoveAnswer,
    TreeDiagramMoveRequest,
    TreeDiagramNode,
} from './types';
import type { TreeDiagramOrientation } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface TreeDiagramProps<S extends string | string[] | null = string | string[] | null> {
    /** The nodes, flat: a node names its parent by `parentKey`; siblings keep this order. */
    nodes: TreeDiagramNode[];
    /** The tree's name, as a screen reader hears it and as the head shows it. */
    label: string;
    /** Where the children go: `down` (the default), `up`, `across` or `across-reverse`. */
    orientation?: TreeDiagramOrientation;
    /** Stack the children of a node whose children are all leaves; down and up only. */
    compact?: boolean;
    /** `card` (200×64, the default) or `pill` (150×32). */
    template?: 'card' | 'pill';
    /**
     * The selected node (written `v-model:selected`): a key or `null` under `single`, a
     * list of keys under `multiple`. Its type is the value bound to it.
     */
    selected?: S;
    /** `single` (the default), `multiple` or `none`. */
    selection?: 'single' | 'multiple' | 'none';
    /** The deepest level open at first when `open` is not given: 2. */
    openDepth?: number;
    /** Draw the connectors from a selected node to the root in `--primary`. */
    highlightPath?: boolean;
    /** Draw the minimap in the box's bottom end corner. */
    minimap?: boolean;
    /** Draw only the nodes in view: on above 200 drawn nodes by default. */
    virtual?: boolean;
    /** Draw the head (the filter and "Levels") and the zoom plate. */
    toolbar?: boolean;
    /** Below this breakpoint the tree is an outline: `sm`, or `false` for never. */
    compactBelow?: 'sm' | 'md' | false;
    /** The ground the diagram sits on: on `card`, the zoom plate and the minimap take it. */
    surface?: 'page' | 'card';
    /** Fit the tree into the box when it is first drawn. */
    fit?: boolean;
    /** Asked for the children of an `unloaded` node as it opens. */
    load?: (key: string) => Promise<unknown>;
    /** A node was moved: the answer keeps it or puts it back. */
    move?: (move: TreeDiagramMoveRequest) => TreeDiagramMoveAnswer;
    /** A node's own menu rows, after the family's. */
    actions?: (node: TreeDiagramNode) => TreeDiagramAction[];
    class?: HTMLAttributes['class'];
}
