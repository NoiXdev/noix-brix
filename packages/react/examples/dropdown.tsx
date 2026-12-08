import { Dropdown, type DropdownItem } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [status, setStatus] = useState('In workshop');
    const items: DropdownItem[] = [
        { kind: 'action', label: 'Mark as ready', handler: () => setStatus('Ready') },
        { kind: 'action', label: 'Order a part', handler: () => setStatus('Waiting for a part') },
    ];
    return (
        <>
            <Dropdown label="Job actions" items={items} />
            <p>{status}</p>
        </>
    );
}
