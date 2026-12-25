import type { TreeMoveEvent } from '@noix-dev/brix-core';
import type { ComponentType, ReactNode } from 'react';

/** A state tone a node's start edge, or a pill's dot, takes: the status dot's fills. */
export type TreeDiagramTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** One node of a tree diagram, given flat: a node names its parent by `parentKey`. */
export interface TreeDiagramNode {
    key: string;
    /** The node it is drawn under; none, `null` or a key no node has: a top node. */
    parentKey?: string | null;
    /** Its title. */
    label: string;
    /** Its second line. */
    detail?: string;
    /** A face at its start: initials, or a picture with the initials as its fallback. */
    face?: { initials: string; src?: string };
    /** An icon at its start, on a `--muted` tile, where it has no face. */
    icon?: ComponentType<{ className?: string }>;
    /** Its start edge (a pill's dot) in a state tone. */
    tone?: TreeDiagramTone;
    /** Its children are not in `nodes` yet: `load` is asked for them when it opens. */
    unloaded?: boolean;
    /** It cannot be moved, and nothing is moved into it. */
    locked?: boolean;
    /** It fades and stays focusable: it opens and shuts, and is never selected or moved. */
    disabled?: boolean;
}

/** A drop the caller answers: the node, its new parent and index, and where it was. */
export interface TreeDiagramMoveRequest extends TreeMoveEvent {
    node: TreeDiagramNode;
    by: 'key' | 'pointer';
    from: { parentKey: string | null; index: number };
}

/**
 * `true` or nothing keeps the move; `false` puts the node back; a string puts it back and is said
 * and drawn as the reason; a promise is waited for.
 */
export type TreeDiagramMoveAnswer = boolean | string | void | Promise<boolean | string | void>;

/** What `renderNode` is given. */
export interface TreeDiagramNodeSlotProps {
    node: TreeDiagramNode;
    selected: boolean;
    open: boolean;
    /** Whether the filter finds it. */
    matches: boolean;
}

/** One row a caller adds to a node's menu. */
export interface TreeDiagramAction {
    key: string;
    label: string;
    icon?: ComponentType<{ className?: string }>;
    danger?: boolean;
    disabled?: boolean;
    onSelect: (node: TreeDiagramNode) => void;
}

/** A card's content, drawn in the card's box. It must hold nothing that can be pressed. */
export type TreeDiagramRenderNode = (props: TreeDiagramNodeSlotProps) => ReactNode;
