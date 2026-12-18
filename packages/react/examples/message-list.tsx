import { useState } from 'react';
import { MessageList, type MessageListItem, type SelectionKey } from '@noix-dev/brix-react';

const MESSAGES: MessageListItem[] = [
    {
        key: 'm1',
        sender: 'Mara Linden',
        subject: 'Gravel bike: chain still skipping',
        preview: 'On the first climb the chain jumped twice.',
        date: '2026-12-18T08:42:00Z',
        unread: true,
    },
    {
        key: 'm2',
        sender: 'Hannah Voss',
        subject: 'Cargo bike collection on Tuesday',
        date: '2026-12-17T12:00:00Z',
    },
    { key: 'm3', sender: 'Lena Hartwig', subject: 'Tandem wheel build', date: '2026-11-30' },
];

export function Example() {
    const [active, setActive] = useState<SelectionKey | null>(null);
    const [selected, setSelected] = useState<SelectionKey[]>([]);
    const [, setOpened] = useState<SelectionKey | null>(null);
    return (
        <MessageList
            label="Workshop"
            messages={MESSAGES}
            active={active}
            onActiveChange={setActive}
            selected={selected}
            onSelectedChange={setSelected}
            onOpen={setOpened}
        />
    );
}
