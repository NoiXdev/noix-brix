/**
 * The workshop's part categories and storage areas, as the stage 20 page draws them. Shared by both
 * playgrounds' sortable tree pages, so it names neither package: the row shape below is the
 * family's own, written out.
 */
interface TreeRow {
    key: string;
    parentKey?: string | null;
    label: string;
    meta?: string;
    disabled?: boolean;
}

/** The catalogue's part categories: three levels, a leaf under every top row but Tools. */
export const partCategories: TreeRow[] = [
    { key: 'drivetrain', label: 'Drivetrain', meta: '48 parts' },
    { key: 'chains', parentKey: 'drivetrain', label: 'Chains', meta: '12' },
    { key: 'cassettes', parentKey: 'drivetrain', label: 'Cassettes', meta: '9' },
    { key: 'chainrings', parentKey: 'drivetrain', label: 'Chainrings', meta: '7' },
    { key: 'brakes', label: 'Brakes', meta: '28 parts' },
    { key: 'pads', parentKey: 'brakes', label: 'Pads', meta: '22' },
    { key: 'rotors', parentKey: 'brakes', label: 'Rotors', meta: '6' },
    { key: 'wheels', label: 'Wheels', meta: '31 parts' },
    { key: 'rims', parentKey: 'wheels', label: 'Rims', meta: '14' },
    { key: 'tyres', parentKey: 'wheels', label: 'Tyres', meta: '17' },
    { key: 'tools', label: 'Tools', meta: '15 parts' },
];

/** The rows a page opens at first. */
export const partCategoriesOpen = ['drivetrain', 'brakes'];

/** Tools is the workshop's own shelf: it cannot be lifted, and still takes rows into it. */
export const categoryMovable = (row: TreeRow): boolean => row.key !== 'tools';

/** The storage areas, drawn at the touch size on a phone's width. */
export const storageAreas: TreeRow[] = [
    { key: 'front', label: 'Front counter', meta: '3 shelves' },
    { key: 'counter-a', parentKey: 'front', label: 'Shelf A' },
    { key: 'counter-b', parentKey: 'front', label: 'Shelf B' },
    { key: 'back', label: 'Back room', meta: '5 racks' },
    { key: 'rack-1', parentKey: 'back', label: 'Wheel rack' },
    { key: 'rack-2', parentKey: 'back', label: 'Frame hooks' },
    { key: 'yard', label: 'Yard shed', meta: 'Closed in winter' },
];

/**
 * The refusing caller: Brakes holds brake parts only, so a row from elsewhere is refused there
 * with the reason, which the tree draws under itself for 6 seconds.
 */
export function refuseIntoBrakes(
    rows: readonly TreeRow[],
    move: { key: string; parentKey: string | null },
): string | void {
    const into = move.parentKey;
    if (into === null) return;
    const chain = (key: string | null | undefined): string[] => {
        const out: string[] = [];
        let at = key;
        while (at != null) {
            out.push(at);
            at = rows.find((row) => row.key === at)?.parentKey;
        }
        return out;
    };
    const target = chain(into);
    const from = chain(move.key);
    if (target.includes('brakes') && !from.slice(1).includes('brakes')) {
        return 'Brakes holds brake parts only.';
    }
}
