/** One part of a treemap's or a sunburst's tree of shares. */
export interface ShareNode {
    /** Says which part it is, unique in the tree; what `path` and a press hand back. */
    id: string;
    /** The part's name, on its tile, in the table and in what a screen reader hears. */
    label: string;
    /**
     * A leaf's size; a value at 0 or under, or not a finite number, is left out. A branch's value
     * is the sum of its children's, and one given here is ignored.
     */
    value?: number;
    /** The parts inside it. */
    children?: ShareNode[];
    /**
     * A custom property's name (`--warning`) to draw the part and the parts inside it with, in
     * place of its group's series colour. Anything else is ignored. A role the caller names is
     * theirs to measure.
     */
    role?: string;
}
