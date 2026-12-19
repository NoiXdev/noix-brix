import { useState } from 'react';
import { MessageBody, MessageHeader, type MessageAction } from '@noix-dev/brix-react';

const ACTIONS: MessageAction[] = [
    { key: 'reply', label: 'Reply' },
    { key: 'forward', label: 'Forward' },
    { key: 'archive', label: 'Archive' },
];
const HTML =
    '<p>On the first climb the chain jumped twice.</p><img src="https://spokeworks.example/chain.jpg" alt="The chain">';

export function Example() {
    const [remote, setRemote] = useState(false);
    const [, setPressed] = useState('');
    return (
        <article>
            <MessageHeader
                subject="Gravel bike: chain still skipping"
                from={{ name: 'Mara Linden', address: 'mara@spokeworks.example' }}
                to={[{ name: 'Bench desk', address: 'bench@spokeworks.example' }]}
                date="2026-12-18T08:42:00Z"
                actions={ACTIONS}
                onAction={setPressed}
            />
            <MessageBody
                html={HTML}
                subject="Gravel bike: chain still skipping"
                remoteContent={remote}
                onShowRemote={() => setRemote(true)}
            />
        </article>
    );
}
