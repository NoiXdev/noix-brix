/** A node of a sankey: a place a flow comes from, passes through or ends at. */
export interface SankeyNode {
    /** Says which node it is, unique in the chart; what a link names and `onNodePress` hands back. */
    id: string;
    /** The node's name, beside its bar, in the readout, the table and what a screen reader hears. */
    label: string;
    /** The group whose colour the bar takes; without one the node is a group of its own. */
    group?: string;
}

/** A flow from one node to another. */
export interface SankeyLink {
    /** The id of the node the flow leaves. */
    from: string;
    /** The id of the node the flow reaches. */
    to: string;
    /**
     * How much flows; a value at 0 or under, or not a finite number, or a link to a node that is not
     * given, is left out.
     */
    value: number;
}

/** A group of nodes that share a colour. */
export interface SankeyGroup {
    /** Says which group it is, as a node's `group` names it. */
    id: string;
    /** The group's name. The sankey draws no legend, so the drawing reads it nowhere yet. */
    label: string;
    /**
     * A custom property's name (`--warning`) to fill the group's bars with, in place of its series
     * colour. Anything else is ignored. A role the caller names is theirs to measure.
     */
    role?: string;
}
