import { useState } from 'react';
import { NavSidebar, TreeNav, TreeNavSection, type TreeNavRow } from '@noix-dev/brix-react';

const rows: TreeNavRow[] = [
    { key: 'inbox', label: 'Inbox', to: '/mail/inbox', count: 3, strong: true },
    { key: 'drafts', label: 'Drafts', to: '/mail/drafts' },
    { key: 'sent', label: 'Sent', to: '/mail/sent' },
    { key: 'suppliers', label: 'Suppliers', to: '/mail/suppliers' },
    { key: 'tyres', parentKey: 'suppliers', label: 'Tyres', to: '/mail/tyres', count: 2 },
    { key: 'bench', label: 'Bench notes', to: '/mail/bench' },
];

export function Example() {
    const [open, setOpen] = useState<string[]>([]);
    return (
        <NavSidebar
            aria-label="Mail"
            onNavigate={(to, event) => {
                event.preventDefault();
                window.history.pushState(null, '', to);
            }}
        >
            <TreeNavSection title="Front desk">
                <TreeNav rows={rows} current="inbox" open={open} onOpenChange={setOpen} />
            </TreeNavSection>
        </NavSidebar>
    );
}
