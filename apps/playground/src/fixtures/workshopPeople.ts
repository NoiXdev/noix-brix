/**
 * The bicycle workshop's people and teams, as the stage 23 page draws its tree diagram: the
 * owner, the repair bench, the shop floor and the hire fleet, with a courier under its lead.
 * Shared by both playgrounds' tree diagram pages, so it names neither package: the node shape
 * below is the family's own, written out.
 */
interface TreeDiagramNode {
    key: string;
    parentKey?: string | null;
    label: string;
    detail?: string;
    tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
    face?: { initials: string; src?: string };
    unloaded?: boolean;
    locked?: boolean;
    disabled?: boolean;
}
/** The part of a move request the fleet's rule reads. */
interface TreeDiagramMoveRequest {
    key: string;
    parentKey: string | null;
}
export const workshopPeople: TreeDiagramNode[] = [
    { key: 'owner', label: 'Mara Lind', detail: 'Owner', face: { initials: 'ML' } },
    {
        key: 'bench',
        parentKey: 'owner',
        label: 'Repair bench',
        detail: 'Jonas Weber',
        tone: 'success',
    },
    {
        key: 'jonas',
        parentKey: 'bench',
        label: 'Jonas Weber',
        detail: 'Lead mechanic',
        face: { initials: 'JW' },
    },
    {
        key: 'ada',
        parentKey: 'bench',
        label: 'Ada Novak',
        detail: 'Mechanic',
        face: { initials: 'AN' },
    },
    {
        key: 'piet',
        parentKey: 'bench',
        label: 'Piet Haas',
        detail: 'Wheel builder',
        face: { initials: 'PH' },
    },
    { key: 'shop', parentKey: 'owner', label: 'Shop floor', detail: 'Lea Brandt', tone: 'info' },
    {
        key: 'lea',
        parentKey: 'shop',
        label: 'Lea Brandt',
        detail: 'Sales',
        face: { initials: 'LB' },
    },
    {
        key: 'sam',
        parentKey: 'shop',
        label: 'Sam Okafor',
        detail: 'Parts counter',
        face: { initials: 'SO' },
    },
    {
        key: 'fleet',
        parentKey: 'owner',
        label: 'Hire fleet',
        detail: 'Tom Albers',
        tone: 'warning',
        locked: true,
    },
    {
        key: 'tom',
        parentKey: 'fleet',
        label: 'Tom Albers',
        detail: 'Fleet lead',
        face: { initials: 'TA' },
    },
    { key: 'ben', parentKey: 'tom', label: 'Ben Ito', detail: 'Courier', face: { initials: 'BI' } },
    {
        key: 'ivy',
        parentKey: 'tom',
        label: 'Ivy Moreau',
        detail: 'Courier',
        face: { initials: 'IM' },
        disabled: true,
    },
];

/** The teams under the owner, asked for when the stock room opens: it has none yet. */
export const stockRoom: TreeDiagramNode = {
    key: 'stock',
    parentKey: 'owner',
    label: 'Stock room',
    detail: 'Asks for its people',
    unloaded: true,
};

/** The hire fleet takes no mechanics: a move of one into it is refused, with the reason. */
export function refuseIntoFleet(nodes: readonly TreeDiagramNode[], move: TreeDiagramMoveRequest) {
    const benchPeople = new Set(nodes.filter((n) => n.parentKey === 'bench').map((n) => n.key));
    if (move.parentKey === 'tom' && benchPeople.has(move.key)) {
        return 'The hire fleet takes couriers only.';
    }
    return undefined;
}
