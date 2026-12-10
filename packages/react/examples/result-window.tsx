import { ResultWindow, ResultWindowTrigger, type ResultSection } from '@noix-dev/brix-react';
import { useState } from 'react';

const sections: ResultSection[] = [
    {
        key: 'customers',
        heading: 'Customers',
        rows: [
            {
                id: 'c1',
                label: 'Linden, Mara',
                secondary: 'mara@example.org',
                leading: { kind: 'avatar', initials: 'ML' },
                opens: '/customers/1',
            },
        ],
    },
];

export function Example() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    return (
        <>
            <ResultWindowTrigger
                label="Search"
                keys={['Ctrl', 'K']}
                onClick={() => setOpen(true)}
            />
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
