/**
 * The shape `navCountTotal` reads: any navigation node with an optional `count` and optional
 * `children`. Both component packages' `NavNode` fits it, whatever their `icon` holds.
 */
export interface NavCountNode {
    /** What waits behind the row. Only a finite number above 0 counts. */
    count?: number;
    /** The count's tone: `danger` is urgent, anything else neutral. */
    countTone?: string;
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

/**
 * The tone of what waits in a whole menu: `danger` when any count a row draws is in the danger
 * tone, `neutral` when counts are drawn and none of them is, and `undefined` when none is drawn.
 * It reaches into sections and groups as `navCountTotal` does and reads only what a row draws. A
 * tab bar's More entry draws its dot in this tone while its sheet holds a count.
 */
export function navCountTone(nodes: readonly NavCountNode[]): 'neutral' | 'danger' | undefined {
    let tone: 'neutral' | 'danger' | undefined;
    for (const node of nodes) {
        const own = node.children
            ? navCountTone(node.children)
            : isNavCount(node.count)
              ? node.countTone === 'danger'
                  ? 'danger'
                  : 'neutral'
              : undefined;
        if (own === 'danger') return 'danger';
        tone ??= own;
    }
    return tone;
}
