/**
 * The shape `navCountTotal` reads: any navigation node with an optional `count` and optional
 * `children`. Both component packages' `NavNode` fits it, whatever their `icon` holds.
 */
export interface NavCountNode {
    /** What waits behind the row. Only a finite number above 0 counts. */
    count?: number;
    /** A section's or a group's nodes. */
    children?: readonly NavCountNode[];
}

/** Whether a count is one a row draws: a finite number above 0. */
export function isNavCount(count: number | undefined): count is number {
    return typeof count === 'number' && Number.isFinite(count) && count > 0;
}

/**
 * What waits in a whole menu: the sum of every count a row draws, reaching into sections and
 * groups. A count of 0 or less, or one that is not a finite number, adds nothing, as it draws
 * nothing; nor does the `count` of a node that has `children` (a section or a group), which no
 * row draws. The object door's form of the total a `NavSidebar` reports as `waiting`.
 */
export function navCountTotal(nodes: readonly NavCountNode[]): number {
    let total = 0;
    for (const node of nodes) {
        if (node.children) total += navCountTotal(node.children);
        else if (isNavCount(node.count)) total += node.count;
    }
    return total;
}
