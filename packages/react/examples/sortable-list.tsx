import { SortableList, type SortableItem } from '@noix-dev/brix-react';
import { useState } from 'react';

const STEPS: SortableItem[] = [
    { id: 'frame', label: 'Inspect frame' },
    { id: 'wheels', label: 'True wheels' },
    { id: 'lube', label: 'Lube chain' },
    { id: 'brakes', label: 'Adjust brakes' },
    { id: 'ride', label: 'Test ride' },
];

export function Example() {
    const [steps, setSteps] = useState(STEPS);
    return <SortableList items={steps} label="Repair checklist" moveButtons onReorder={setSteps} />;
}
