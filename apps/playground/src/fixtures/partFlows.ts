/** The sankey page's demo data, typed here so that either playground can read it. */
export interface PartNode {
    id: string;
    label: string;
    group?: string;
}
export interface PartLink {
    from: string;
    to: string;
    value: number;
}
export interface PartGroup {
    id: string;
    label: string;
    role?: string;
}

/** Where the parts on the shelf came from and where they went this month. */
export const partNodes: PartNode[] = [
    { id: 'wholesaler', label: 'Wholesaler', group: 'supply' },
    { id: 'second-hand', label: 'Second-hand', group: 'supply' },
    { id: 'own', label: "Customer's own", group: 'supply' },
    { id: 'fitted', label: 'Fitted to a bike', group: 'bench' },
    { id: 'spares', label: 'Kept as spares', group: 'bench' },
    { id: 'billed', label: 'Billed', group: 'out' },
    { id: 'warranty', label: 'Under warranty', group: 'out' },
    { id: 'returned', label: 'Returned', group: 'out' },
];

export const partLinks: PartLink[] = [
    { from: 'wholesaler', to: 'fitted', value: 100 },
    { from: 'wholesaler', to: 'spares', value: 20 },
    { from: 'second-hand', to: 'fitted', value: 30 },
    { from: 'second-hand', to: 'spares', value: 10 },
    { from: 'own', to: 'fitted', value: 20 },
    { from: 'fitted', to: 'billed', value: 128 },
    { from: 'fitted', to: 'warranty', value: 22 },
    { from: 'spares', to: 'returned', value: 30 },
];

export const partGroups: PartGroup[] = [
    { id: 'supply', label: 'Where the parts came from' },
    { id: 'bench', label: 'On the bench' },
    { id: 'out', label: 'Where they went' },
];

/** The same flows with a part that went back to the wholesaler: a loop, left out. */
export const partLinksWithLoop: PartLink[] = [
    ...partLinks,
    { from: 'returned', to: 'wholesaler', value: 6 },
];

/** The same nodes naming no group: every node takes the first series colour. */
export const partNodesUngrouped: PartNode[] = partNodes.map(({ id, label }) => ({ id, label }));

/** The same nodes, each its own group: past five groups the ones with least flow fold into Other. */
export const partNodesEach: PartNode[] = partNodes.map(({ id, label }) => ({
    id,
    label,
    group: id,
}));
