import { moveTreeRow } from '@noix-dev/brix-core';
import { SortableTree, type SortableTreeNode } from '@noix-dev/brix-react';
import { useState } from 'react';

const CATEGORIES: SortableTreeNode[] = [
    { key: 'drivetrain', label: 'Drivetrain', meta: '48 parts' },
    { key: 'chains', parentKey: 'drivetrain', label: 'Chains', meta: '12' },
    { key: 'cassettes', parentKey: 'drivetrain', label: 'Cassettes', meta: '9' },
    { key: 'brakes', label: 'Brakes', meta: '28 parts' },
    { key: 'pads', parentKey: 'brakes', label: 'Pads', meta: '22' },
];

export function Example() {
    const [rows, setRows] = useState(CATEGORIES);
    const [open, setOpen] = useState(['drivetrain']);
    const [selected, setSelected] = useState<string | null>(null);
    return (
        <SortableTree
            label="Part categories"
            rows={rows}
            open={open}
            onOpenChange={setOpen}
            selected={selected}
            onSelectedChange={setSelected}
            onMove={(request) => setRows((now) => moveTreeRow(now, request))}
        />
    );
}
