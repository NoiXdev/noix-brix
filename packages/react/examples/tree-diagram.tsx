import { moveTreeRow } from '@noix-dev/brix-core';
import { TreeDiagram, type TreeDiagramNode } from '@noix-dev/brix-react';
import { useState } from 'react';

const PEOPLE: TreeDiagramNode[] = [
    { key: 'owner', label: 'Mara Lind', detail: 'Owner', face: { initials: 'ML' } },
    { key: 'bench', parentKey: 'owner', label: 'Repair bench', detail: 'Jonas Weber' },
    { key: 'jonas', parentKey: 'bench', label: 'Jonas Weber', detail: 'Mechanic' },
    { key: 'ada', parentKey: 'bench', label: 'Ada Novak', detail: 'Mechanic' },
    { key: 'shop', parentKey: 'owner', label: 'Shop floor', detail: 'Lea Brandt' },
];

export function Example() {
    const [people, setPeople] = useState(PEOPLE);
    const [selected, setSelected] = useState<string | null>(null);
    return (
        <>
            <TreeDiagram
                label="Workshop people"
                nodes={people}
                selected={selected}
                onSelectedChange={setSelected}
                onMove={(request) => setPeople((now) => moveTreeRow(now, request))}
            />
            <p>Selected: {selected ?? 'nobody'}</p>
        </>
    );
}
