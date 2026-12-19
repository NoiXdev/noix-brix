import { useState } from 'react';
import {
    ChatStream,
    ConversationList,
    type ChatConversationItem,
    type ChatKey,
    type ChatMessageItem,
} from '@noix-dev/brix-react';

const CONVERSATIONS: ChatConversationItem[] = [
    { key: 'team', name: 'Workshop team', kind: 'room', unread: 2 },
    { key: 'mara', name: 'Mara Linden', kind: 'direct' },
];
const mara = { id: 'mara', name: 'Mara Linden' };
const MESSAGES: ChatMessageItem[] = [
    { key: 'm1', author: mara, date: '2026-12-18T08:30:00Z', text: 'Is the gravel bike ready?' },
    {
        key: 'm2',
        author: { id: 'me', name: 'Nora Albers' },
        date: '2026-12-18T08:32:00Z',
        text: 'Thursday at nine.',
        state: 'read',
    },
];

export function Example() {
    const [active, setActive] = useState<ChatKey | null>('mara');
    return (
        <>
            <ConversationList
                label="Conversations"
                conversations={CONVERSATIONS}
                active={active}
                onActiveChange={setActive}
            />
            <ChatStream label="Messages with Mara Linden" messages={MESSAGES} me="me" />
        </>
    );
}
