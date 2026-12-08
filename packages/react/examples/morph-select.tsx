import { MorphSelect } from '@noix-dev/brix-react';
import { useState } from 'react';

const types = [
    { value: 'customer', label: 'Customer' },
    { value: 'job', label: 'Repair job' },
];

async function search(type: string, q: string) {
    return [{ id: 1, label: `${type} ${q}` }];
}

export function Example() {
    const [related, setRelated] = useState<{ type: string; id: number } | null>(null);

    return (
        <MorphSelect
            aria-label="Related record"
            value={related}
            onValueChange={setRelated}
            types={types}
            search={search}
        />
    );
}
