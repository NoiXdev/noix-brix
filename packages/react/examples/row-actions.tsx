import { RowActions } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [status, setStatus] = useState('In workshop');
    const actions = [
        { label: 'Mark as ready', handler: () => setStatus('Ready') },
        { label: 'Order a part', handler: () => setStatus('Waiting for a part') },
    ];
    return <RowActions actions={actions}>Job 1042: {status}</RowActions>;
}
