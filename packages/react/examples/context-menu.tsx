import { ContextMenu } from '@noix-dev/brix-react';
import { useState } from 'react';

export function Example() {
    const [name, setName] = useState('Front wheel');
    const actions = [
        { label: 'Rename', handler: () => setName('Front wheel, trued') },
        { label: 'Duplicate', handler: () => setName('Front wheel (copy)') },
        { label: 'Remove', danger: true, handler: () => setName('Removed') },
    ];
    return (
        <ContextMenu actions={actions} label="Part actions">
            <div tabIndex={0}>{name}</div>
        </ContextMenu>
    );
}
