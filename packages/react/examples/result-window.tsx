import { Button, ResultWindow, type ResultSection } from '@noix-dev/brix-react';
import { useState } from 'react';

const sections: ResultSection[] = [
    {
        key: 'jobs',
        heading: 'Repair jobs',
        rows: [{ id: 'w1043', label: 'W-1043 New chain', opens: '/jobs/1043' }],
    },
];

export function Example() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    return (
        <>
            <Button onClick={() => setOpen(true)}>Search</Button>
            <ResultWindow
                open={open}
                onOpenChange={setOpen}
                query={query}
                onQueryChange={setQuery}
                sections={sections}
            />
        </>
    );
}
