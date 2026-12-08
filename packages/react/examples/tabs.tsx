import { Tabs } from '@noix-dev/brix-react';
import { useState } from 'react';

const items = [
    { value: 'jobs', label: 'Repair jobs' },
    { value: 'parts', label: 'Parts' },
];

export function Example() {
    const [tab, setTab] = useState('jobs');

    return (
        <Tabs
            value={tab}
            onValueChange={setTab}
            items={items}
            listLabel="Workshop"
            panels={{
                jobs: 'Three bikes are on the bench.',
                parts: 'Chains and tyres are on the shelf.',
            }}
        />
    );
}
