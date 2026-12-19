import {
    SortableGroup,
    SortableList,
    type SortableItem,
    type SortableMove,
} from '@noix-dev/brix-react';
import { useState } from 'react';

const BENCHES: Record<string, SortableItem[]> = {
    'bench-1': [
        { id: '1040', label: '#1040 Gear tune' },
        { id: '1042', label: '#1042 Brake bleed' },
    ],
    'bench-2': [{ id: '1044', label: '#1044 Headset service' }],
};

export function Example() {
    const [benches, setBenches] = useState(BENCHES);
    const move = ({ item, from, to, toIndex }: SortableMove) =>
        setBenches((lists) => {
            const next = { ...lists, [from]: lists[from]!.filter((each) => each.id !== item.id) };
            const into = next[to]!;
            return { ...next, [to]: [...into.slice(0, toIndex), item, ...into.slice(toIndex)] };
        });
    return (
        <SortableGroup label="Workshop benches" onMove={move}>
            <div>
                <SortableList listId="bench-1" label="Bench 1 · Mara" items={benches['bench-1']!} />
                <SortableList
                    listId="bench-2"
                    label="Bench 2 · Tomás"
                    items={benches['bench-2']!}
                />
            </div>
        </SortableGroup>
    );
}
